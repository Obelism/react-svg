// Else vitest takes the library's config from the folder above
import { defineConfig } from "vitest/config"

export default defineConfig({ test: { include: ["tests/**/*.test.ts"] } })
