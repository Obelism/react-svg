import { stet } from "@obelism/stet/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "waku/config"
import { codeSamples } from "./src/code-samples.ts"
import { docs } from "./src/docs/plugin.ts"

export default defineConfig({
	vite: stet({ static: true, plugins: [react(), codeSamples(), docs()] }),
})
