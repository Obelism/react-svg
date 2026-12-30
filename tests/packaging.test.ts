// @vitest-environment node
import { execFileSync } from "node:child_process"
import { join } from "node:path"

import { build } from "vite"
import { describe, expect, it } from "vitest"

const ROOT = join(import.meta.dirname, "..")

describe("published package", () => {
	it.each(["esm.mts", "cjs.cts"])(
		"has a callable default import under NodeNext in %s",
		(fixture) => {
			const args = [
				join(ROOT, "node_modules/typescript/bin/tsc"),
				"--ignoreConfig",
				"--module",
				"NodeNext",
				"--moduleResolution",
				"NodeNext",
				"--strict",
				"--noEmit",
				join(ROOT, "tests/fixtures/node-next", fixture),
			]

			// tsc reports on stdout, which the thrown error's message leaves out.
			let output = ""
			try {
				execFileSync(process.execPath, args, { cwd: ROOT, encoding: "utf8" })
			} catch (error) {
				output = (error as { stdout: string }).stdout
			}

			expect(output).toBe("")
		},
		60_000,
	)

	it("tree-shakes the store and components away from createSvgConfig", async () => {
		const entry = "\0entry"
		const dist = join(ROOT, "dist/index.mjs")

		const result = await build({
			configFile: false,
			logLevel: "silent",
			plugins: [
				{
					name: "entry",
					resolveId: (id) => (id === entry ? id : undefined),
					load: (id) =>
						id === entry
							? `import { createSvgConfig } from ${JSON.stringify(dist)}\nconsole.log(createSvgConfig({ svgMap: {} }))`
							: undefined,
				},
			],
			build: {
				write: false,
				minify: false,
				rollupOptions: { input: entry, external: /^react($|\/|-dom)/ },
			},
		})

		const outputs = [result].flat() as { output: { code?: string }[] }[]
		const code = outputs
			.flatMap(({ output }) => output.map((chunk) => chunk.code ?? ""))
			.join("")

		expect(code).toContain("_RI")
		expect(code).not.toContain("SvgFetchError")
	}, 60_000)
})
