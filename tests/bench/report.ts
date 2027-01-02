import type { BenchResult } from "vitest"

/** Runs one registration and prints a single machine-readable result line, so
 * runs before and after a change compare without reading a table.
 */
export const report = (
	registration: { run: () => Promise<BenchResult> },
	bytes: number,
): Promise<BenchResult> =>
	registration.run().then((result) => {
		const mb = bytes / (1024 * 1024)
		console.log(
			`bench ${JSON.stringify({
				name: result.name,
				meanMs: Number((result.latency?.mean ?? 0).toFixed(4)),
				hz: Math.round(result.throughput?.mean ?? 0),
				mbPerS: Math.round(mb * (result.throughput?.mean ?? 0)),
				runs: result.runs ?? 0,
			})}`,
		)
		return result
	})
