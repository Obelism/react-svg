"use client"

import React, { useEffect, useState } from "react"

type UseStoreSnapshot = <Snapshot>(
	subscribe: (onStoreChange: () => void) => () => void,
	getSnapshot: () => Snapshot,
	getServerSnapshot: () => Snapshot,
) => Snapshot

/**
 * React 17 always renders synchronously, so reading the store during render is
 * enough there. `getSnapshot` may only change together with `subscribe`.
 */
export const useStoreSnapshotLegacy: UseStoreSnapshot = (
	subscribe,
	getSnapshot,
) => {
	const [, rerender] = useState({})
	const snapshot = getSnapshot()

	// biome-ignore lint/correctness/useExhaustiveDependencies: the snapshot is only compared with the one this subscription started from
	useEffect((): (() => void) => {
		const unsubscribe = subscribe((): void => rerender({}))
		// The store can change between the render and this effect.
		if (getSnapshot() !== snapshot) rerender({})
		return unsubscribe
	}, [subscribe])

	return snapshot
}

// Read off the default export: React 17 has no such named export to import.
export const useStoreSnapshot: UseStoreSnapshot =
	React.useSyncExternalStore ?? useStoreSnapshotLegacy
