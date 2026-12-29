declare module "virtual:code-samples" {
	const samples: { config: string; page: string }
	export default samples
}
declare module "virtual:docs" {
	const docs: (import("./docs/load.ts").DocSource &
		import("./docs/markdown.ts").Rendered)[]
	export default docs
}
