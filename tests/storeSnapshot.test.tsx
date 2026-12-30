import { act, render } from "@testing-library/react"
import { useLayoutEffect, useSyncExternalStore } from "react"
import { describe, expect, it } from "vitest"

import {
	useStoreSnapshot,
	useStoreSnapshotLegacy,
} from "../src/functions/useStoreSnapshot"

const createStore = () => {
	const listeners = new Set<() => void>()
	let value = "a"
	return {
		listeners,
		get: () => value,
		set: (next: string) => {
			value = next
			for (const listener of [...listeners]) listener()
		},
		subscribe: (listener: () => void) => {
			listeners.add(listener)
			return () => {
				listeners.delete(listener)
			}
		},
	}
}

type Store = ReturnType<typeof createStore>

const Value = ({ store }: { store: Store }) => (
	<p>{useStoreSnapshotLegacy(store.subscribe, store.get, store.get)}</p>
)

const ChangedBeforeSubscribing = ({ store }: { store: Store }) => {
	useLayoutEffect(() => store.set("b"), [store])
	return <Value store={store} />
}

describe("useStoreSnapshot", () => {
	it("is React's own hook where React has one", () => {
		expect(useStoreSnapshot).toBe(useSyncExternalStore)
	})
})

describe("useStoreSnapshotLegacy", () => {
	it("follows the store until it unmounts", () => {
		const store = createStore()
		const { container, unmount } = render(<Value store={store} />)
		expect(container.textContent).toBe("a")

		act(() => store.set("b"))
		expect(container.textContent).toBe("b")

		unmount()
		expect(store.listeners.size).toBe(0)
	})

	it("picks up a change made before it subscribed", () => {
		const store = createStore()
		const { container } = render(<ChangedBeforeSubscribing store={store} />)

		expect(container.textContent).toBe("b")
	})

	it("moves to another store with its subscription", () => {
		const first = createStore()
		const second = createStore()
		second.set("c")
		const { container, rerender } = render(<Value store={first} />)
		rerender(<Value store={second} />)

		expect(container.textContent).toBe("c")
		expect(first.listeners.size).toBe(0)

		act(() => second.set("d"))
		expect(container.textContent).toBe("d")
	})
})
