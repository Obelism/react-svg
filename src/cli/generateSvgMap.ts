import { readdir, readFile, realpath, stat } from "node:fs/promises"
import { join, relative, resolve, sep } from "node:path"

import { parseDimensions } from "./parseDimensions"
import {
	byCodeUnit,
	renderSvgMapModule,
	type SvgMapEntry,
} from "./renderModule"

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
	error?: string
}

const URL_BREAKING = /[#?%\\]/

export const keyProblem = (key: string): string | undefined => {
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

export const readSvgFiles = async (folder: string): Promise<SvgFile[]> => {
	const root = resolve(folder)

	const info = await stat(root).catch(() => {
		throw new CliError(`svg folder not found: ${folder}`)
	})
	if (!info.isDirectory()) throw new CliError(`not a folder: ${folder}`)

	const files = await findSvgFiles(root)
	if (files.length === 0) throw new CliError(`no .svg files found in ${folder}`)

	const svgFiles = await Promise.all(
		files.map(async (file): Promise<SvgFile> => {
			const path = relative(root, file).split(sep).join("/")
			const key = path.slice(0, -".svg".length)
			const problem = keyProblem(key)
			if (problem) return { path, key, error: problem }

			try {
				return { path, key, source: await readFile(file, "utf8") }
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
		}),
	)

	return svgFiles.sort((a, b) => byCodeUnit(a.key, b.key))
}

export type Generation =
	| { ok: true; entries: SvgMapEntry[]; source: string }
	| { ok: false; errors: string[] }

export const generateSvgMap = (files: SvgFile[]): Generation => {
	const entries: SvgMapEntry[] = []
	const errors: string[] = []

	for (const { path, key, source, error } of files) {
		const problem = error ?? keyProblem(key)
		if (problem) {
			errors.push(`${path}: ${problem}`)
			continue
		}
		const result = parseDimensions(source ?? "")
		if ("error" in result) {
			errors.push(`${path}: ${result.error}`)
			continue
		}
		entries.push([key, result.dimensions])
	}

	if (errors.length > 0) return { ok: false, errors }

	entries.sort(([a], [b]) => byCodeUnit(a, b))
	return { ok: true, entries, source: renderSvgMapModule(entries) }
}
