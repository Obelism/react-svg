import { createHighlighterCore, type HighlighterCore } from "shiki/core"
import { createJavaScriptRegexEngine } from "shiki/engine/javascript"
import css from "shiki/langs/css.mjs"
import diff from "shiki/langs/diff.mjs"
import json from "shiki/langs/json.mjs"
import sh from "shiki/langs/shellscript.mjs"
import tsx from "shiki/langs/tsx.mjs"
import ts from "shiki/langs/typescript.mjs"
import xml from "shiki/langs/xml.mjs"

const colored = (
	foreground: string,
	...scope: string[]
): { scope: string[]; settings: { foreground: string } } => ({
	scope,
	settings: { foreground },
})

export const THEME = {
	name: "obelism",
	type: "dark" as const,
	colors: { "editor.background": "#1f1d1b", "editor.foreground": "#f2f0ec" },
	tokenColors: [
		colored("#8b857e", "comment", "punctuation.definition.comment"),
		colored(
			"#9cc3f5",
			"string",
			"string punctuation.definition",
			"support.type.property-name",
		),
		colored(
			"#f2a15b",
			"keyword",
			"storage",
			"constant.numeric",
			"constant.language",
			"entity.name.command",
		),
		// A command's arguments and builtins are no strings or keywords
		colored(
			"#f2f0ec",
			"keyword.operator",
			"storage.type.function.arrow",
			"string.unquoted.argument.shell",
			"support.function.builtin.shell",
		),
		colored("#f2a15b", "keyword.operator.new", "keyword.operator.expression"),
	],
}

export const createHighlighter = (): Promise<HighlighterCore> =>
	createHighlighterCore({
		themes: [THEME],
		langs: [ts, tsx, css, json, sh, diff, xml],
		engine: createJavaScriptRegexEngine(),
	})
