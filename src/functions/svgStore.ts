"use client"

import { useCallback, useEffect, useMemo } from "react"
import * as shim from "use-sync-external-store/shim"

import { getSvgId } from "../_shared/getSvgId"
import { resolveSvgUrl } from "../_shared/resolveSvgUrl"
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

/** Topic-keyed, so a subscriber only hears about what it asked for. */
const topics = new Map<string, Set<Listener>>()

const subscribe = (topic: string, listener: Listener) => {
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

const emit = (topic: string) => {
	const listeners = topics.get(topic)
	if (!listeners) return
	for (const listener of [...listeners]) listener()
}

const markupByUrl = new Map<string, SvgMarkup>()
const inFlight = new Set<string>()

const retryDelay = (retries: number) =>
	RETRY_BASE_MS * 2 ** (retries - 1) * (1 + Math.random() / 2)

const loadSvg = (url: string) => {
	if (markupByUrl.has(url) || inFlight.has(url)) return
	inFlight.add(url)

	let retries = 0

	const attempt = () => {
		svgFetcher(url).then(
			(markup) => {
				inFlight.delete(url)
				markupByUrl.set(url, Object.freeze({ __html: markup }))
				emit(url)
			},
			(error: Error) => {
				if (
					shouldRetrySvgFetch(error) &&
					retries < MAX_RETRIES &&
					(topics.get(url)?.size ?? 0) > 0
				) {
					retries++
					setTimeout(attempt, retryDelay(retries))
					return
				}
				inFlight.delete(url)
				if (process.env.NODE_ENV !== "production") console.error(error)
			},
		)
	}

	attempt()
}

/**
 * The stored markup for `url`. The snapshot is the same frozen object for as
 * long as the markup is, so a re-render never hands the group a new value and
 * React leaves its `innerHTML` alone. Server snapshot `undefined` on purpose:
 * nothing is cached on the server, and the client's first render has to match
 * the server HTML even when the store is warm.
 */
export const useSvgMarkup = (url: string): SvgMarkup | undefined => {
	const markup = useSyncExternalStore(
		useCallback(
			(onStoreChange: () => void) => subscribe(url, onStoreChange),
			[url],
		),
		() => markupByUrl.get(url),
		() => undefined,
	)

	useEffect(() => {
		loadSvg(url)
	}, [url])

	return markup
}

type LinkedSet = { keys: Set<string>; version: number }

const linkedSets = new Map<string, LinkedSet>()

const getLinkedSet = (namespace: string): LinkedSet => {
	let set = linkedSets.get(namespace)
	if (!set) {
		set = { keys: new Set(), version: 0 }
		linkedSets.set(namespace, set)
	}
	return set
}

const setTopic = (namespace: string) => `${namespace}\u0000`
const linkTopic = (namespace: string, svg: string, url: string) =>
	`${namespace}\u0000${svg}\u0000${url}`

/** One member of the linked set, ready for the definitions block to render. */
export type LinkedSvgEntry = {
	key: string
	id: string
	url: string
}

/**
 * What a single linked svg needs: the id to point a `<use>` at, whether its
 * markup has arrived, and how to add itself to the set.
 */
export const useLinkedSvg = (svg: string, url: string) => {
	const { namespace } = useSvgConfig()
	const linkedSet = getLinkedSet(namespace)

	const loaded = useCallback(
		() => linkedSet.keys.has(svg) && markupByUrl.has(url),
		[linkedSet, svg, url],
	)

	const isLoaded = useSyncExternalStore(
		useCallback(
			(onStoreChange: () => void) => {
				const unsubscribers = [
					subscribe(linkTopic(namespace, svg, url), onStoreChange),
					subscribe(url, onStoreChange),
				]
				return () => {
					for (const unsubscribe of unsubscribers) unsubscribe()
				}
			},
			[namespace, svg, url],
		),
		loaded,
		() => false,
	)

	const register = useCallback(() => {
		if (linkedSet.keys.has(svg)) return
		linkedSet.keys.add(svg)
		linkedSet.version++
		emit(linkTopic(namespace, svg, url))
		emit(setTopic(namespace))
	}, [linkedSet, namespace, svg, url])

	return { id: getSvgId(namespace, svg), loaded: isLoaded, register }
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
	const linkedSet = getLinkedSet(namespace)

	const version = useSyncExternalStore(
		useCallback(
			(onStoreChange: () => void) =>
				subscribe(setTopic(namespace), onStoreChange),
			[namespace],
		),
		() => linkedSet.version,
		() => 0,
	)

	return useMemo(() => {
		void version
		return [...linkedSet.keys]
			.filter((key) => Object.hasOwn(config.svgMap, key))
			.map((key) => ({
				key,
				id: getSvgId(namespace, key),
				url: resolveSvgUrl(config, key),
			}))
	}, [version, config, namespace, linkedSet])
}
