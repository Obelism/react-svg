import type { SvgMap } from "../config/types"

export const joinSvgPath = (folder: string, file: string): string =>
	`${folder}${folder.at(-1) === "/" ? "" : "/"}${file}`

export const formatSvgPath = <SvgMapT extends SvgMap>(
	file: keyof SvgMapT,
	folder?: string,
): string => {
	if (typeof folder !== "string")
		throw new Error(
			"setupReactSvg - rootFolder is required when not providing a path to svg entries",
		)
	return joinSvgPath(folder, `${String(file)}.svg`)
}
