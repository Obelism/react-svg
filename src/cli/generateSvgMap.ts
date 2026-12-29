import { readdir, readFile, realpath, stat } from "node:fs/promises"
import { join, relative, resolve, sep } from "node:path"

import { CliError } from "./cliError"
import { parseDimensions } from "./parseDimensions"
import { planDirectSvg } from "./planDirectSvg"
import { renderSvgMapModule, type SvgMapEntry } from "./renderModule"
import {
	composeSprite,
	resolveSets,
	type SetRequest,
	SPRITE_COMMENT,
	SPRITE_SUFFIX,
	type Sprite,
} from "./spriteSets"

export { CliError }

export type SvgFile = {
	/** Relative to the folder, forward slashes, with extension. */
	path: string
	key: string
	source?: string
	bytes?: Buffer
	/** The real path, behind any symlinks. */
	target?: string
	error?: string
}

export type DirectSummary = {
	/** Files referenced directly. */
	referenced: number
	/** Path → its new content, for files given an id. */
	rewrites: Map<string, string>
	/** Path and reason for every file left on the definitions block. */
	declined: [path: string, reason: string][]
}

export type Generation =
	| {
			ok: true
			entries: SvgMapEntry[]
			source: string
			direct: DirectSummary
			sprites?: Sprite[]
	  }
	| { ok: false; errors: string[] }

const URL_BREAKING = /[#?%\\]/

const keyProblem = (key: string): string | undefined => {
	const bad = URL_BREAKING.exec(key)
	return bad
		? `the name contains "${bad[0]}", which a url cannot resolve; rename the file`
		: undefined
}

const findSvgFiles = async (root: string): Promise<string[]> => {
	const files: string[] = []

	const walk = async (dir: string, ancestors: string[]): Promise<void> => {
		const entries = await readdir(dir, { withFileTypes: true })

		for (const entry of entries) {
			const full = join(dir, entry.name)

			if (!entry.isSymbolicLink()) {
				if (entry.isDirectory()) {
					await walk(full, [...ancestors, await realpath(full)])
				} else if (entry.isFile() && entry.name.endsWith(".svg")) {
					files.push(full)
				}
				continue
			}

			const target = await stat(full).catch(() => null)
			if (!target) {
				if (entry.name.endsWith(".svg")) files.push(full)
				continue
			}
			if (target.isDirectory()) {
				// `ancestors` is the real path of every directory above, so a link
				// back to one of them would walk forever.
				const real = await realpath(full)
				if (!ancestors.includes(real)) await walk(full, [...ancestors, real])
			} else if (target.isFile() && entry.name.endsWith(".svg")) {
				files.push(full)
			}
		}
	}

	await walk(root, [await realpath(root)])
	return files
}

const UTF8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })

const readSvg = async (
	path: string,
	key: string,
	file: string,
): Promise<SvgFile> => {
	try {
		const bytes = await readFile(file)
		const target = await realpath(file)
		return { path, key, bytes, target, source: bytes.toString("utf8") }
	} catch (error) {
		const code = (error as NodeJS.ErrnoException).code
		return {
			path,
			key,
			error:
				code === "ENOENT"
					? "dangling symlink"
					: `cannot read file: ${code ?? (error as Error).message}`,
		}
	}
}

/** Decodes the file's bytes when they are valid UTF-8, or null. */
const decodeUtf8 = (bytes: Buffer): string | null => {
	try {
		return UTF8.decode(bytes)
	} catch {
		return null
	}
}

/** A `*.sprite.svg` this command wrote; anyone else's is an svg like any other. */
const isGeneratedSprite = async (file: string): Promise<boolean> => {
	if (!file.endsWith(SPRITE_SUFFIX)) return false
	const source = await readFile(file, "utf8").catch(() => "")
	return source.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0] === SPRITE_COMMENT
}

export const readSvgFolder = async (
	folder: string,
): Promise<{ files: SvgFile[]; sprites: string[] }> => {
	const root = resolve(folder)

	const info = await stat(root).catch(() => {
		throw new CliError(`svg folder not found: ${folder}`)
	})
	if (!info.isDirectory()) throw new CliError(`not a folder: ${folder}`)

	const nameOf = (file: string): string =>
		relative(root, file).split(sep).join("/")
	const found = await findSvgFiles(root)
	const generated = await Promise.all(found.map(isGeneratedSprite))
	const files = found.filter((_file, index) => !generated[index])
	if (files.length === 0) throw new CliError(`no .svg files found in ${folder}`)
	const sprites = found
		.filter((_file, index) => generated[index])
		.map(nameOf)
		.sort()

	const read = await Promise.all(
		files.map(async (file): Promise<SvgFile> => {
			const path = nameOf(file)
			const key = path.slice(0, -".svg".length)
			const problem = keyProblem(key)
			if (problem) return { path, key, error: problem }
			return readSvg(path, key, file)
		}),
	)
	return { files: read, sprites }
}

export const generateSvgMap = (
	files: SvgFile[],
	options: { direct?: boolean; sets?: readonly SetRequest[] } = {},
): Generation => {
	const entries: SvgMapEntry[] = []
	const errors: string[] = []
	const rewrites = new Map<string, string>()
	const declined: [path: string, reason: string][] = []
	let referenced = 0

	const sets = resolveSets(
		options.sets ?? [],
		files.map(({ key }) => key),
	)
	const memberKeys = new Set([...sets.values()].flat())
	const memberTargets = new Set<string>()
	const sources = new Map<string, string | null>()
	for (const { key, source, bytes, target } of files) {
		if (!memberKeys.has(key)) continue
		if (target !== undefined) memberTargets.add(target)
		sources.set(key, bytes ? decodeUtf8(bytes) : (source ?? ""))
	}

	for (const { path, key, source, bytes, target, error } of files) {
		if (error) {
			errors.push(`${path}: ${error}`)
			continue
		}
		const result = parseDimensions(source ?? "")
		if ("error" in result) {
			errors.push(`${path}: ${result.error}`)
			continue
		}

		if (!options.direct || memberKeys.has(key)) {
			entries.push([key, result.dimensions])
			continue
		}

		const decoded = bytes ? decodeUtf8(bytes) : (source ?? "")
		const plan =
			decoded === null
				? ({ ok: false, reason: "is not valid UTF-8" } as const)
				: planDirectSvg(decoded)

		if (!plan.ok) {
			declined.push([path, plan.reason])
			entries.push([key, result.dimensions])
			continue
		}

		if (
			plan.rewritten !== null &&
			target !== undefined &&
			memberTargets.has(target)
		) {
			declined.push([path, "shares its file with an svg in a set"])
			entries.push([key, result.dimensions])
			continue
		}

		referenced++
		if (plan.rewritten !== null) rewrites.set(path, plan.rewritten)
		entries.push([key, { ...result.dimensions, id: plan.id }])
	}

	if (errors.length > 0) return { ok: false, errors }

	const sprites = [...sets].map(([name, keys]) =>
		composeSprite(
			name,
			keys.map((key) => [key, sources.get(key) ?? null] as const),
		),
	)
	const spriteOf = new Map<string, string>()
	for (const { file, version, members } of sprites) {
		for (const key of members) spriteOf.set(key, `${file}?v=${version}`)
	}
	const withSprites = entries.map(([key, entry]): SvgMapEntry => {
		const sprite = spriteOf.get(key)
		return [key, sprite === undefined ? entry : { ...entry, sprite }]
	})

	return {
		ok: true,
		entries: withSprites,
		source: renderSvgMapModule(withSprites),
		direct: { referenced, rewrites, declined },
		...(options.sets?.length ? { sprites } : {}),
	}
}
