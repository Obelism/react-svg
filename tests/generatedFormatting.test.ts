import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, describe, expect, it } from "vitest"

import { renderSvgMapModule } from "../src/cli/renderModule"

const BIOME = join(import.meta.dirname, "..", "node_modules", ".bin", "biome")

let dir: string

afterEach(() => {
	if (dir) rmSync(dir, { recursive: true, force: true })
	dir = ""
})

describe("generated module formatting", () => {
	it("Biome's defaults leave it byte-identical", () => {
		const source = renderSvgMapModule([
			["arrow-back", { width: 24, height: 24 }],
			[
				"some/very/deeply/nested/icon-name-that-is-long-enough-to-need-wrapping",
				{ width: 1155, height: 1000 },
			],
			["__proto__", { width: 1, height: 2 }],
		])

		dir = mkdtempSync(join(tmpdir(), "react-svg-format-"))
		// Biome only formats paths under its config root, so the temp dir is the
		// root and the config is its defaults.
		writeFileSync(
			join(dir, "biome.json"),
			'{ "formatter": { "enabled": true } }',
		)
		const file = join(dir, "svgMap.ts")
		writeFileSync(file, source)

		const result = spawnSync(BIOME, ["format", "--write", "svgMap.ts"], {
			cwd: dir,
			encoding: "utf8",
		})

		expect(result.error).toBeUndefined()
		expect(result.status, result.stderr).toBe(0)
		expect(readFileSync(file, "utf8")).toBe(source)
	})
})
