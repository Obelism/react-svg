import { stet } from "@obelism/stet/vite"
import react from "@vitejs/plugin-react"
import { mergeConfig } from "vite"
import { defineConfig } from "waku/config"
import { codeSamples } from "./src/code-samples.ts"

// Only for the library linked from the repo root, see examples/waku
const resolve = {
	noExternal: ["@obelism/react-svg"],
	dedupe: ["react", "react-dom"],
}

export default defineConfig({
	vite: mergeConfig(stet({ static: true, plugins: [react(), codeSamples()] }), {
		resolve,
		environments: { rsc: { resolve }, ssr: { resolve } },
	}),
})
