import { readdir, readFile, stat } from "node:fs/promises"
import { join, relative, resolve, sep } from "node:path"

import type { SvgMap } from "../config/types"
import { parseDimensions } from "./parseDimensions"
import { byCodeUnit, renderSvgMapModule } from "./renderModule"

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
	source: string
}

const findSvgFiles = async (folder: string): Promise<string[]> => {
	const files: string[] = []

	const walk = async (dir: string): Promise<void> => {
		const entries = await readdir(dir, { withFileTypes: true })
		for (const entry of entries) {
			const full = join(dir, entry.name)
			if (entry.isDirectory()) await walk(full)
			else if (entry.isFile() && entry.name.endsWith(".svg")) files.push(full)
		}
	}

	await walk(folder)
	return files
}

/** Every svg under `folder`, keyed by its path without the extension. */
export const readSvgFiles = async (folder: string): Promise<SvgFile[]> => {
	const root = resolve(folder)

	const info = await stat(root).catch(() => {
		throw new CliError(`svg folder not found: ${folder}`)
	})
	if (!info.isDirectory()) throw new CliError(`not a folder: ${folder}`)

	const files = await findSvgFiles(root)
	if (files.length === 0) throw new CliError(`no .svg files found in ${folder}`)

	const svgFiles = await Promise.all(
		files.map(async (file) => {
			const path = relative(root, file).split(sep).join("/")
			return {
				path,
				key: path.slice(0, -".svg".length),
				source: await readFile(file, "utf8"),
			}
		}),
	)

	return svgFiles.sort((a, b) => byCodeUnit(a.key, b.key))
}

export type Generation =
	| { ok: true; svgMap: SvgMap; source: string }
	| { ok: false; errors: string[] }

/** Dimensions for every file, or every file's reason it has none. */
export const generateSvgMap = (files: SvgFile[]): Generation => {
	const svgMap: SvgMap = {}
	const errors: string[] = []

	for (const { path, key, source } of files) {
		const result = parseDimensions(source)
		if ("error" in result) {
			errors.push(`${path}: ${result.error}`)
			continue
		}
		svgMap[key] = result.dimensions
	}

	if (errors.length > 0) return { ok: false, errors }

	return { ok: true, svgMap, source: renderSvgMapModule(svgMap) }
}
