"use client"

import { useCallback, useEffect, useMemo } from "react"
import * as shim from "use-sync-external-store/shim"

import { getSvgId } from "../_shared/getSvgId"
import { resolveSvgUrl } from "../_shared/resolveSvgUrl"
import { scopeSvgIds } from "../_shared/scopeSvgIds"
import { useSvgConfig } from "../config/SvgConfigContext"
import { shouldRetrySvgFetch, svgFetcher } from "./svgFetcher"

const { useSyncExternalStore } = shim

/**
 * Store and hooks in one module on purpose: the state lives at module scope, so
 * a second copy of this module would mean a second store. The build pins it to
 * one chunk per format (tests/boundaries.test.ts).
 */

type Listener = () => void

export type SvgMarkup = Readonly<{ __html: string }>

const RETRY_BASE_MS = 1_000
const MAX_RETRIES = 3

const hasOwn = (target: object, key: string): boolean =>
	// biome-ignore lint/suspicious/noPrototypeBuiltins: the ES2018 target has no built-in own-property check
	Object.prototype.hasOwnProperty.call(target, key)

/** Topic-keyed, so a subscriber only hears about what it asked for. */
const topics = new Map<string, Set<Listener>>()

const subscribe = (topic: string, listener: Listener): (() => void) => {
	let listeners = topics.get(topic)
	if (!listeners) {
		listeners = new Set()
		topics.set(topic, listeners)
	}
	listeners.add(listener)

	return () => {
		listeners.delete(listener)
		if (listeners.size === 0 && topics.get(topic) === listeners)
			topics.delete(topic)
	}
}

const emit = (topic: string): void => {
	const listeners = topics.get(topic)
	if (!listeners) return
	for (const listener of [...listeners]) listener()
}

const hasSubscribers = (topic: string): boolean =>
	(topics.get(topic)?.size ?? 0) > 0

const markupByUrl = new Map<string, SvgMarkup>()
const inFlight = new Set<string>()

const retryDelay = (retries: number): number =>
	RETRY_BASE_MS * 2 ** (retries - 1) * (1 + Math.random() / 2)

const loadSvg = (url: string): void => {
	if (markupByUrl.has(url) || inFlight.has(url)) return
	inFlight.add(url)

	let retries = 0

	const attempt = (): void => {
		svgFetcher(url).then(
			(markup): void => {
				inFlight.delete(url)
				markupByUrl.set(
					url,
					Object.freeze({ __html: scopeSvgIds(markup, url) }),
				)
				emit(url)
			},
			(error: Error): void => {
				if (shouldRetrySvgFetch(error) && retries < MAX_RETRIES) {
					retries++
					setTimeout((): void => {
						if (!hasSubscribers(url)) {
							inFlight.delete(url)
							return
						}
						attempt()
					}, retryDelay(retries))
					return
				}
				inFlight.delete(url)
				if (process.env.NODE_ENV !== "production") console.error(error)
			},
		)
	}

	attempt()
}

/** Asks for the markup of `url` to be loaded once mounted. */
export const useSvgLoad = (url: string): void => {
	useEffect((): void => {
		loadSvg(url)
	}, [url])
}

/**
 * The stored markup for `url`, as one frozen object per url so React never
 * re-parses the group's contents on a re-render.
 */
export const useSvgMarkup = (url: string): SvgMarkup | undefined => {
	const markup = useSyncExternalStore(
		useCallback(
			(onStoreChange: () => void): (() => void) =>
				subscribe(url, onStoreChange),
			[url],
		),
		(): SvgMarkup | undefined => markupByUrl.get(url),
		(): undefined => undefined,
	)

	useSvgLoad(url)

	return markup
}

type LinkedSet = { keys: Set<string>; version: number }

const linkedSets = new Map<string, LinkedSet>()

const getLinkedSet = (namespace: string): LinkedSet | undefined =>
	linkedSets.get(namespace)

const linkedSetOf = (namespace: string): LinkedSet => {
	let set = linkedSets.get(namespace)
	if (!set) {
		set = { keys: new Set(), version: 0 }
		linkedSets.set(namespace, set)
	}
	return set
}

const linkedSetTopic = (namespace: string): string => `${namespace}\u0000`
const linkTopic = (namespace: string, svg: string, url: string): string =>
	`${namespace}\u0000${svg}\u0000${url}`

export type LinkedSvgEntry = {
	key: string
	id: string
	url: string
}

export const useLinkedSvg = (
	svg: string,
	url: string,
): { id: string; loaded: boolean; register: () => void } => {
	const { namespace } = useSvgConfig()

	const getLoaded = useCallback(
		(): boolean =>
			!!getLinkedSet(namespace)?.keys.has(svg) && markupByUrl.has(url),
		[namespace, svg, url],
	)

	const loaded = useSyncExternalStore(
		useCallback(
			(onStoreChange: () => void): (() => void) => {
				const unsubscribers = [
					subscribe(linkTopic(namespace, svg, url), onStoreChange),
					subscribe(url, onStoreChange),
				]
				return (): void => {
					for (const unsubscribe of unsubscribers) unsubscribe()
				}
			},
			[namespace, svg, url],
		),
		getLoaded,
		(): false => false,
	)

	const register = useCallback((): void => {
		const set = linkedSetOf(namespace)
		if (set.keys.has(svg)) return
		set.keys.add(svg)
		set.version++
		emit(linkTopic(namespace, svg, url))
		emit(linkedSetTopic(namespace))
	}, [namespace, svg, url])

	return { id: getSvgId(namespace, svg), loaded, register }
}

/**
 * The part of the linked set this config is responsible for defining.
 *
 * Keys belonging to a different svg map are filtered out: the set is shared by
 * namespace, so two configs on one namespace see each other's keys and must not
 * define them under the same ids.
 */
export const useLinkedSvgs = (): LinkedSvgEntry[] => {
	const config = useSvgConfig()
	const { namespace } = config

	const version = useSyncExternalStore(
		useCallback(
			(onStoreChange: () => void): (() => void) =>
				subscribe(linkedSetTopic(namespace), onStoreChange),
			[namespace],
		),
		(): number => getLinkedSet(namespace)?.version ?? 0,
		(): 0 => 0,
	)

	return useMemo((): LinkedSvgEntry[] => {
		const set = getLinkedSet(namespace)
		if (version === 0 || !set) return []
		return [...set.keys]
			.filter((key) => hasOwn(config.svgMap, key))
			.map(
				(key): LinkedSvgEntry => ({
					key,
					id: getSvgId(namespace, key),
					url: resolveSvgUrl(config, key),
				}),
			)
	}, [version, config, namespace])
}
