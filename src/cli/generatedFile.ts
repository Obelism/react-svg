export const normalize = (source: string): string =>
	source.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n")

/** Whether a file is ours to overwrite or skip, going by its header. */
export const hasFirstLine = (source: string, header: string): boolean =>
	normalize(source).split("\n", 1)[0] === header
