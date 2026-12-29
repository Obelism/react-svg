import {
	chmod,
	mkdir,
	readFile,
	realpath,
	rename,
	rm,
	stat,
	writeFile,
} from "node:fs/promises"
import { basename, dirname, join, resolve } from "node:path"
import { parseArgs } from "node:util"

import { CliError } from "./cliError"
import { hasFirstLine, normalize } from "./generatedFile"
import {
	type DirectSummary,
	generateSvgMap,
	readSvgFolder,
} from "./generateSvgMap"
import { GENERATED_HEADER } from "./renderModule"
import {
	parseSets,
	type SetRequest,
	SPRITE_COMMENT,
	type Sprite,
} from "./spriteSets"

export type CliIO = {
	stdout: (text: string) => void
	stderr: (text: string) => void
}

export type ParsedCli =
	| { help: true }
	| {
			help: false
			folder: string
			out: string
			check: boolean
			direct: boolean
			sets: SetRequest[]
	  }

const USAGE = `Usage: react-svg generate <folder> --out <file.ts> [--check] [--direct]
                          [--set <name>=<key>[,<key>…]]…

Generates the svg map from every .svg in <folder> recursively.

Options:
  --out <file>   where to write the generated module
  --check        write nothing; exit 1 when the output is missing or stale
  --direct       reference svg files directly where safe: adds \`id\` to their
                 entries and edits the svg files that have none
  --set <name>=<key>[,<key>…]
                 put svgs that appear together in <folder>/<name>.sprite.svg;
                 folder/* takes every svg under a folder. Repeatable
  --help         show this message`

type Args = {
	values: {
		out?: string
		check?: boolean
		direct?: boolean
		set?: string[]
		help?: boolean
	}
	positionals: string[]
}

const readArgs = (argv: string[]): Args => {
	try {
		return parseArgs({
			args: argv,
			allowPositionals: true,
			options: {
				out: { type: "string" },
				check: { type: "boolean", default: false },
				direct: { type: "boolean", default: false },
				set: { type: "string", multiple: true },
				help: { type: "boolean", default: false },
			},
		})
	} catch (error) {
		throw new CliError((error as Error).message)
	}
}

const parseCli = (argv: string[]): ParsedCli => {
	const { values, positionals } = readArgs(argv)
	if (values.help) return { help: true }

	const [command, folder, ...rest] = positionals
	if (!command) throw new CliError('missing "generate". Run --help for usage.')
	if (command !== "generate")
		throw new CliError(
			`unknown command "${command}"; only "generate" is supported. Run with --help for usage.`,
		)
	if (!folder) throw new CliError("missing <folder>. Run --help for usage.")
	if (rest.length > 0) throw new CliError(`unexpected argument "${rest[0]}"`)
	if (!values.out)
		throw new CliError("missing --out <file>. Run --help for usage.")

	return {
		help: false,
		folder,
		out: values.out,
		check: Boolean(values.check),
		direct: Boolean(values.direct),
		sets: parseSets(values.set ?? []),
	}
}

const isGenerated = (source: string): boolean =>
	hasFirstLine(source, GENERATED_HEADER)

const readIfExists = async (file: string): Promise<string | null> => {
	try {
		return await readFile(file, "utf8")
	} catch (error) {
		const code = (error as NodeJS.ErrnoException).code
		if (code === "ENOENT") return null
		throw new CliError(
			code === "EISDIR"
				? `--out must be a file, not a folder: ${file}`
				: `cannot read ${file}: ${(error as Error).message}`,
		)
	}
}

const modeOf = async (file: string): Promise<number | undefined> => {
	const info = await stat(file).catch(() => null)
	return info?.isFile() ? info.mode & 0o777 : undefined
}

const writeAtomically = async (
	file: string,
	source: string,
	mode: number | undefined,
): Promise<void> => {
	const dir = dirname(file)
	const temp = join(dir, `.${basename(file)}.${process.pid}.tmp`)

	try {
		await writeFile(temp, source, "utf8")
		if (mode !== undefined) await chmod(temp, mode)
		await rename(temp, file)
	} catch (error) {
		await rm(temp, { force: true })
		throw error
	}
}

/** Follow an existing symlink so the link survives and its target is written. */
const resolveOutput = async (file: string): Promise<string> =>
	realpath(file).catch(() => file)

/** Writes behind a symlink, optionally creating the folder, keeping the mode. */
const writeOutput = async (
	file: string,
	content: string,
	options: { createFolder?: boolean } = {},
): Promise<void> => {
	const target = await resolveOutput(file)
	if (options.createFolder) await mkdir(dirname(target), { recursive: true })
	await writeAtomically(target, content, await modeOf(target))
}

const checkMessage = (
	exists: boolean,
	upToDate: boolean,
	out: string,
): string | null => {
	if (!exists) return `${out} is missing; run react-svg generate`
	if (!upToDate) return `${out} is out of date; run react-svg generate`
	return null
}

const writeSummary = (io: CliIO, summary: DirectSummary): void => {
	const { referenced, declined, rewrites } = summary
	io.stdout(
		`react-svg: ${referenced} svg(s) referenced directly, ${rewrites.size} file(s) given an id`,
	)
	for (const [path, reason] of declined) {
		io.stdout(`react-svg: ${path}: ${reason}; stays on the definitions block`)
	}
}

type StaleSprite = { file: string; content: string; missing: boolean }

const staleSprites = async (
	folder: string,
	sprites: readonly Sprite[],
	svgPaths: readonly string[],
): Promise<StaleSprite[]> => {
	const stale: StaleSprite[] = []
	for (const sprite of sprites) {
		if (sprite.empty) continue
		const { file: name, content } = sprite
		const clash = svgPaths.find(
			(path) => path !== name && path.toLowerCase() === name.toLowerCase(),
		)
		if (clash !== undefined) {
			throw new CliError(
				`${name} differs only in case from ${clash}; rename the set or the file`,
			)
		}
		const file = join(folder, name)
		const existing = await readFile(file, "utf8").catch((error) => {
			if ((error as NodeJS.ErrnoException).code === "ENOENT") return null
			throw new CliError(`cannot read ${file}: ${(error as Error).message}`)
		})
		if (existing !== null && !hasFirstLine(existing, SPRITE_COMMENT)) {
			throw new CliError(
				`refusing to overwrite ${file}: it was not generated by react-svg`,
			)
		}
		if (existing === null || normalize(existing) !== content) {
			stale.push({ file, content, missing: existing === null })
		}
	}
	return stale
}

const writeSetSummary = (io: CliIO, sprites: readonly Sprite[]): void => {
	for (const sprite of sprites) {
		const { name, leftOut } = sprite
		io.stdout(
			sprite.empty
				? `react-svg: set ${name}: no svg can go in, no sprite written`
				: `react-svg: set ${name}: ${sprite.members.length} svg(s), ${Buffer.byteLength(sprite.content)} bytes`,
		)
		for (const [key, reason] of leftOut) {
			io.stdout(`react-svg: ${key}.svg: ${reason}; left out of set ${name}`)
		}
	}
}

const writeUnused = (
	io: CliIO,
	found: readonly string[],
	sprites: readonly Sprite[],
): void => {
	const used = new Set(
		sprites.filter(({ empty }) => !empty).map(({ file }) => file),
	)
	for (const path of found) {
		if (used.has(path)) continue
		io.stdout(
			`react-svg: ${path} is not used by any set; delete it if nothing else needs it`,
		)
	}
}

type Writes = {
	folder: string
	summary: DirectSummary
	sprites: readonly StaleSprite[]
	map: { file: string; source: string } | null
	direct: boolean
}

const writeAll = async ({
	folder,
	summary,
	sprites,
	map,
	direct,
}: Writes): Promise<void> => {
	const targets = new Map<string, string>()
	for (const [path, content] of summary.rewrites) {
		const target = await resolveOutput(resolve(folder, path))
		if (!targets.has(target)) targets.set(target, content)
	}

	try {
		for (const [target, content] of targets) {
			await writeOutput(target, content)
		}
		for (const { file, content } of sprites) {
			await writeOutput(file, content)
		}
		if (map) {
			await writeOutput(map.file, map.source, { createFolder: true })
		}
	} catch (error) {
		const message = describeFsError(error) ?? (error as Error).message
		const partial = [
			direct && (summary.rewrites.size > 0 || sprites.length === 0)
				? "some svg files may already have an id"
				: "",
			sprites.length > 0 ? "some sprites may already be written" : "",
		]
			.filter(Boolean)
			.join(", ")
		throw new CliError(
			partial
				? `${message}; ${partial} and the map may be out of date — rerunning is safe`
				: message,
		)
	}
}

const generate = async (argv: string[], io: CliIO): Promise<number> => {
	const parsed = parseCli(argv)

	if (parsed.help) {
		io.stdout(USAGE)
		return 0
	}

	const { folder, out: outArg, check, direct, sets } = parsed
	const outFile = resolve(outArg)
	const existing = await readIfExists(outFile)

	if (existing !== null && !isGenerated(existing))
		throw new CliError(
			`refusing to overwrite ${outArg}: it was not generated by react-svg`,
		)

	const { files, sprites: found } = await readSvgFolder(folder)
	const result = generateSvgMap(files, { direct, sets })
	if (!result.ok) {
		for (const message of result.errors) io.stderr(`react-svg: ${message}`)
		io.stderr(
			`react-svg: ${result.errors.length} file(s) could not be used; ${outArg} not written`,
		)
		return 1
	}

	const upToDate =
		existing !== null && normalize(existing) === normalize(result.source)
	const summary = result.direct
	const { sprites } = result
	const stale = await staleSprites(folder, sprites, [
		...files.map(({ path }) => path),
		...found,
	])

	if (check) {
		const problems = stale.map(
			({ file, missing }) =>
				`${file} is ${missing ? "missing" : "out of date"}; run react-svg generate`,
		)
		const problem = checkMessage(existing !== null, upToDate, outArg)
		if (problem) problems.unshift(problem)
		if (problems.length > 0) {
			for (const message of problems) io.stderr(`react-svg: ${message}`)
			writeUnused(io, found, sprites)
			return 1
		}
		if (direct && summary.rewrites.size > 0) {
			const names = [...summary.rewrites.keys()]
			io.stderr(
				`react-svg: ${names.length} svg file(s) still need an id: ${names.join(", ")}; run react-svg generate --direct`,
			)
			return 1
		}
		io.stdout(`react-svg: ${outArg} is up to date`)
		return 0
	}

	if (!upToDate || summary.rewrites.size > 0 || stale.length > 0) {
		await writeAll({
			folder,
			summary,
			sprites: stale,
			map: upToDate ? null : { file: outFile, source: result.source },
			direct,
		})
	}
	if (direct) writeSummary(io, summary)
	writeSetSummary(io, sprites)
	writeUnused(io, found, sprites)
	return 0
}

const describeFsError = (error: unknown): string | undefined =>
	error instanceof CliError
		? error.message
		: typeof (error as NodeJS.ErrnoException | undefined)?.code === "string"
			? (error as Error).message
			: undefined

export const runCli = async (argv: string[], io: CliIO): Promise<number> => {
	try {
		return await generate(argv, io)
	} catch (error) {
		const message = describeFsError(error)
		if (message === undefined) throw error
		io.stderr(`react-svg: ${message}`)
		return 1
	}
}
