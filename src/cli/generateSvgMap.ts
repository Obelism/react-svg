import { readdir, readFile, realpath, stat } from "node:fs/promises"
import { join, relative, resolve, sep } from "node:path"

import { parseDimensions } from "./parseDimensions"
import { planDirectSvg } from "./planDirectSvg"
import { renderSvgMapModule, type SvgMapEntry } from "./renderModule"

export class CliError extends Error {
	constructor(message: string) {
		super(message)
		this.name = "CliError"
	}
}

export type SvgFile = {
	/** Relative to the folder, forward slashes, with extension. */
	path: string
	key: string
	source?: string
	/** Raw bytes when they aren't valid UTF-8; only `--direct` needs to care. */
	invalidUtf8?: boolean
	error?: string
}

export type Generation =
	| {
			ok: true
			entries: SvgMapEntry[]
			source: string
			/** File path → its new content, for files `--direct` gave an id. */
			rewrites: Map<string, string>
			/** Keys referenced directly, and the files with a reason they aren't. */
			direct: { keys: Set<string>; declined: [path: string, reason: string][] }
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
		try {
			return { path, key, source: UTF8.decode(bytes) }
		} catch {
			return { path, key, source: bytes.toString("latin1"), invalidUtf8: true }
		}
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

export const readSvgFiles = async (folder: string): Promise<SvgFile[]> => {
	const root = resolve(folder)

	const info = await stat(root).catch(() => {
		throw new CliError(`svg folder not found: ${folder}`)
	})
	if (!info.isDirectory()) throw new CliError(`not a folder: ${folder}`)

	const files = await findSvgFiles(root)
	if (files.length === 0) throw new CliError(`no .svg files found in ${folder}`)

	return Promise.all(
		files.map(async (file): Promise<SvgFile> => {
			const path = relative(root, file).split(sep).join("/")
			const key = path.slice(0, -".svg".length)
			const problem = keyProblem(key)
			if (problem) return { path, key, error: problem }
			return readSvg(path, key, file)
		}),
	)
}

export const generateSvgMap = (
	files: SvgFile[],
	options: { direct?: boolean } = {},
): Generation => {
	const entries: SvgMapEntry[] = []
	const errors: string[] = []
	const rewrites = new Map<string, string>()
	const keys = new Set<string>()
	const declined: [path: string, reason: string][] = []

	for (const { path, key, source, invalidUtf8, error } of files) {
		if (error) {
			errors.push(`${path}: ${error}`)
			continue
		}
		const result = parseDimensions(source ?? "")
		if ("error" in result) {
			errors.push(`${path}: ${result.error}`)
			continue
		}

		if (!options.direct) {
			entries.push([key, result.dimensions])
			continue
		}

		if (invalidUtf8) {
			declined.push([path, "is not valid UTF-8"])
			entries.push([key, result.dimensions])
			continue
		}

		const plan = planDirectSvg(source ?? "")
		if (!plan.ok) {
			declined.push([path, plan.reason])
			entries.push([key, result.dimensions])
			continue
		}

		keys.add(key)
		if (plan.source !== null) rewrites.set(path, plan.source)
		entries.push([key, { ...result.dimensions, id: plan.id }])
	}

	if (errors.length > 0) return { ok: false, errors }

	return {
		ok: true,
		entries,
		source: renderSvgMapModule(entries),
		rewrites,
		direct: { keys, declined },
	}
}
