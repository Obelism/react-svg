import { runCli } from "../cli/generateSvgMap"

runCli(process.argv.slice(2), {
	stdout: (text) => process.stdout.write(`${text}\n`),
	stderr: (text) => process.stderr.write(`${text}\n`),
}).then(
	(code) => {
		process.exitCode = code
	},
	(error: unknown) => {
		process.stderr.write(`${(error as Error)?.stack ?? error}\n`)
		process.exitCode = 1
	},
)
