/** Realistic path data, varied per index so no two paths scan identically. */
const D =
	"M12 2c5.5 0 10 4.5 10 10s-4.5 10-10 10S2 17.5 2 12 6.5 2 12 2zm0 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"

export const pathAt = (i: number): string =>
	`<path d="${D}" fill="#${((i * 17) % 256).toString(16).padStart(2, "0")}3a${i % 10}f" transform="translate(${i * 2} ${i})"/>`

export const paths = (count: number, prefix = ""): string =>
	Array.from({ length: count }, (_, i) => `${prefix}${pathAt(i)}`).join("")

export const bytes = (text: string): number => Buffer.byteLength(text)
