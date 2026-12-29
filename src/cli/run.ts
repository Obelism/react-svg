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

import {
	CliError,
	type DirectSummary,
	generateSvgMap,
	readSvgFiles,
} from "./generateSvgMap"
import { GENERATED_HEADER } from "./renderModule"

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
	  }

const USAGE = `Usage: react-svg generate <folder> --out <file.ts> [--check] [--direct]

Generates the svg map from every .svg in <folder> recursively.

Options:
  --out <file>   where to write the generated module
  --check        write nothing; exit 1 when the output is missing or stale
  --direct       reference svg files directly where safe: adds \`id\` to their
                 entries and edits the svg files that have none
  --help         show this message`

const parseCli = (argv: string[]): ParsedCli => {
	let parsed: ReturnType<typeof parseArgs>
	try {
		parsed = parseArgs({
			args: argv,
			allowPositionals: true,
			options: {
				out: { type: "string" },
				check: { type: "boolean", default: false },
				direct: { type: "boolean", default: false },
				help: { type: "boolean", default: false },
			},
		})
	} catch (error) {
		throw new CliError((error as Error).message)
	}

	const { values, positionals } = parsed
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
	}
}

const normalize = (source: string): string =>
	source.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n")

const firstLine = (source: string): string => normalize(source).split("\n")[0]

const isGenerated = (source: string): boolean =>
	firstLine(source) === GENERATED_HEADER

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

/** Writes the changed svg files, each target once, then the map module when it changed. */
const writeDirect = async (
	folder: string,
	summary: DirectSummary,
	writeMap: { file: string; source: string } | null,
): Promise<void> => {
	const targets = new Map<string, string>()
	for (const [path, content] of summary.rewrites) {
		const target = await resolveOutput(resolve(folder, path))
		if (!targets.has(target)) targets.set(target, content)
	}

	try {
		for (const [target, content] of targets) {
			await writeOutput(target, content)
		}
		if (writeMap) {
			await writeOutput(writeMap.file, writeMap.source, {
				createFolder: true,
			})
		}
	} catch (error) {
		const message = describeFsError(error) ?? (error as Error).message
		throw new CliError(
			`${message}; some svg files may already have an id and the map may be out of date — rerunning is safe`,
		)
	}
}

const generate = async (argv: string[], io: CliIO): Promise<number> => {
	const parsed = parseCli(argv)

	if (parsed.help) {
		io.stdout(USAGE)
		return 0
	}

	const { folder, out: outArg, check, direct } = parsed
	const outFile = resolve(outArg)
	const existing = await readIfExists(outFile)

	if (existing !== null && !isGenerated(existing))
		throw new CliError(
			`refusing to overwrite ${outArg}: it was not generated by react-svg`,
		)

	const result = generateSvgMap(await readSvgFiles(folder), { direct })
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

	if (check) {
		const problem = checkMessage(existing !== null, upToDate, outArg)
		if (problem) {
			io.stderr(`react-svg: ${problem}`)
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

	if (direct) {
		if (!upToDate || summary.rewrites.size > 0) {
			await writeDirect(
				folder,
				summary,
				upToDate ? null : { file: outFile, source: result.source },
			)
		}
		writeSummary(io, summary)
		return 0
	}

	if (!upToDate) {
		await writeOutput(outFile, result.source, { createFolder: true })
	}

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
