# Markup lives in an internal store

Until now the fetched svg markup and the linked set were kept in SWR's cache:
the markup under its url, the set and each svg's loaded flag under prefixed
keys. That made an application-level `<SWRConfig value={{ fetcher }}>` part of
this library's behaviour. SWR resolves a key with the nearest fetcher, so an
app's fetcher was called with keys like `obelism-react-svg-_RI-linked`, and its
JSON answer was written where the linked set lived. Linked svgs then vanished
from the definitions block with nothing logged.

We decided the library owns its cache. A small module-level store
(`src/functions/svgStore.ts`) holds the markup by url and one linked set per
namespace, and the hooks in it are the only way components read either. A url
is in flight at most once, transient failures retry up to three times, and a
final failure forgets the url so a later mount tries again. Each stored markup
is one frozen `{ __html }` object, so React sees the same value on every render
and never re-parses the group's contents.

## Consequences

- `swr` is no longer a dependency or a peer dependency. The hooks read the store
  through React's own `useSyncExternalStore`, with a small fallback
  (`src/functions/useStoreSnapshot.ts`) because the peer range starts at
  React 17, which does not have it. The `use-sync-external-store` shim did this
  first, but it is CommonJS, which a browser can't load when Vite serves this
  package without prebundling it.
- The store's state lives at module scope, so there must only ever be one copy
  of its chunk. A build that duplicates it would give two linked sets and two
  markup caches; `tests/boundaries.test.ts` asserts exactly one store chunk per
  module format.
- Listeners are keyed by topic (a url, a namespace). A linked svg subscribes to
  its own topic, not the set, so hundreds of svgs registering in one commit do
  not each wake every other subscriber.
- Server rendering reads `undefined` from the store's server snapshot, so the
  server never emits markup and hydration never mismatches even when the store
  is already warm on the client.
- A linked svg's `loaded` is derived: its key is in its namespace's linked set
  and markup for its url is stored. The definitions block no longer reports
  arrival back, so `useMarkLinkedSvgLoaded` and its `onLoaded` plumbing are
  gone.
