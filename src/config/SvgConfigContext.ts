"use client"

import { createContext, useContext } from "react"
import { resolveSvgUrl } from "../_shared/resolveSvgUrl"
import type { SvgConfig } from "./types"

export const SvgConfigContext = createContext<SvgConfig | null>(null)

SvgConfigContext.displayName = "SvgConfigContext"

/**
 * @function useSvgConfig
 * @description Resolve the config a component should use: an explicitly passed
 * `config` prop wins, otherwise the nearest `<SvgProvider />` provides it.
 */
export const useSvgConfig = (config?: SvgConfig): SvgConfig => {
	const contextConfig = useContext(SvgConfigContext)
	const resolvedConfig = config || contextConfig

	if (!resolvedConfig) {
		throw new Error(
			"react-svg - No svg config found. Render this component inside a configured <SvgProvider />, pass it a `config` prop, or use the components returned by setupReactSvg(...)",
		)
	}

	return resolvedConfig
}

/**
 * Whether the surrounding provider renders a definitions block entry for
 * exactly this svg: same namespace, has the key, and resolves it to the same url.
 */
export const contextDefinesSvg = (
	contextConfig: SvgConfig | null,
	config: SvgConfig,
	key: string,
): boolean =>
	contextConfig !== null &&
	contextConfig.namespace === config.namespace &&
	// biome-ignore lint/suspicious/noPrototypeBuiltins: the ES2018 target has no built-in own-property check
	Object.prototype.hasOwnProperty.call(contextConfig.svgMap, key) &&
	resolveSvgUrl(contextConfig, key) === resolveSvgUrl(config, key)
