# Signal Web — Architecture

This fork makes Signal Desktop run as a **self-hosted web app / PWA**. The
Electron main process is replaced by a Node.js **bridge server**; the renderer
(the entire Signal UI, which upstream ships as the main-window preload bundle)
is rebuilt as a browser bundle.

```
┌────────────────────────────┐        ┌─────────────────────────────────┐
│  Browser (PWA)             │        │  Bridge server (Node, self-host)│
│                            │        │                                 │
│  Signal UI bundle          │  WS    │  RPC router                     │
│   ts/** (React/Redux/...)  │◄──────►│   ├─ sql:    ts/sql (sqlcipher) │
│  web shims:                │  HTTP  │   ├─ native: libsignal-client   │
│   electron, node:*,        │◄──────►│   │          (handle registry)  │
│   libsignal Native proxy   │        │   ├─ ipc:    config/locale/...  │
│  service worker + manifest │        │   └─ http:   proxy to Signal    │
└────────────────────────────┘        │  static assets + /api/boot      │
                                      └─────────────────────────────────┘
```

## Why this shape

Upstream v8.x facts that drive the design (see `rolldown.config.ts`):

1. **The main-window app *is* the preload bundle.** `background.html` only
   calls `window.startApp()`; everything (React UI, Redux, textsecure
   protocol code) lives in `bundles/preload/main.js`, a CJS bundle built from
   `ts/windows/main/preload.preload.ts` that runs with `require()` access.
   → The web app is that same bundle, rebuilt with `platform: 'browser'`
   and module shims.

2. **Storage already crosses a process boundary.** The renderer's
   `ts/sql/Client.preload.ts` proxies every DB call over
   `ipcRenderer.invoke('sql-channel:read'|'sql-channel:write', name, v8.serialize(args))`
   to `app/sql_channel.main.ts`, which feeds a pool of worker threads
   (`ts/sql/mainWorker.node.ts`) running `ts/sql/Server.node.ts` on
   `@signalapp/sqlcipher`.
   → We keep the *exact same contract* and move the main-process side onto
   the bridge server. The browser-side `node:v8` shim is the identity
   function; the WebSocket frames are MessagePack (binary-safe), and the
   server re-serializes with real `v8` before invoking `MainSQL`.

3. **All native crypto flows through one module.**
   `@signalapp/libsignal-client/dist/Native.js` loads the `.node` addon once
   and re-exports ~hundreds of flat functions
   (`ECPrivateKey_Generate`, `SessionCipher_EncryptMessage`,
   `AuthenticatedChatConnection_connect`, zkgroup ops, …). Every JS class in
   libsignal wraps these.
   → The browser bundle replaces **only `Native.js`** with an RPC proxy.
   The full libsignal JS API (classes, enums, errors, zkgroup) then works
   verbatim in the browser, while the actual cryptography executes in the
   native library on the server. This is the **crypto bridge**.

4. **Networking to Signal's servers also goes through libsignal**
   (`ts/textsecure/SocketManager.preload.ts` uses libsignal `Net` /
   `ChatConnection`). Because that is Native-proxied too, chat sockets
   terminate **on the bridge server**, which avoids browser CORS/origin
   restrictions entirely. Plain HTTP (CDNs, updates) goes through the
   server's `/api/proxy` allowlisted forwarder.

## The Native RPC proxy (crypto bridge)

- **Handles.** Native functions return opaque Neon handles. The server keeps
  `Map<id, value>`; the browser sees `{ __native_handle: id, __kind }`
  tokens and passes them back in arguments. A `FinalizationRegistry` in the
  browser releases server-side entries when proxies are GC'd.
- **Sync calls.** Most Native functions are synchronous and the JS wrappers
  call them synchronously, so the proxy issues a **synchronous XHR** to
  `POST /api/bridge/sync` (MessagePack body). On a self-hosted/LAN server
  this costs ~1ms per call. Deprecated but universally supported; v2 can
  move crypto-heavy flows into a worker.
- **Async calls.** Functions known to return `Promise` (chat/CDSI/SVR
  connections, store-touching protocol ops) go over the **WebSocket** RPC
  channel so they can interleave with…
- **Callbacks.** Protocol ops receive *stores* (session/identity/prekey
  stores implemented in TS over the app's DB). When native code calls back
  into a store, the server forwards a `callback` frame over the WebSocket,
  the browser executes the real TS store method (which may itself do SQL
  RPC), and replies. Only async-path calls may carry callback objects, so
  no deadlock with sync XHR.
- **Classification.** `scripts/web/generate-native-manifest.mjs` parses
  libsignal's `Native.js` export list + `Native.d.ts`/curated prefixes to
  emit `web/generated/native-manifest.json` (`{ name: 'sync' | 'async' }`).

## Bridge protocol

One WebSocket at `/api/bridge` + one sync HTTP endpoint. Frames are
MessagePack maps (see `web/bridge/protocol.std.ts`):

```
client→server  { t:'req',  id, ns, method, args }
server→client  { t:'res',  id, ok, value | error }
server→client  { t:'cbreq', id, cbId, method, args }   // store callback
client→server  { t:'cbres', id, ok, value | error }
server→client  { t:'push', channel, args }             // ipcRenderer.on(...)
client→server  { t:'release', handles: [id...] }       // GC
```

Namespaces (`ns`): `sql-read`, `sql-write`, `ipc` (invoke channels),
`native` (libsignal), `fs` (attachment file ops).

## Boot sequence

Upstream gets config synchronously via `ipcRenderer.sendSync('get-config')`
etc. The web page loads `web/boot/boot.web.ts` **before** the app bundle; it
fetches `/api/boot` (renderer config, locale messages, locale/country display
names, OS class, theme) and stores it on `globalThis.__SIGNAL_WEB_BOOT__`.
The electron shim answers `sendSync` from that cache, `invoke/send` over the
WebSocket, `on` from push frames, and maps
`contextBridge.exposeInMainWorld(k,v)` to `window[k]=v`.

## Module substitution map (browser bundle)

Built by `rolldown.web.config.ts` from the same entry
(`ts/windows/main/preload.preload.ts`):

| upstream import                         | web replacement                          |
| --------------------------------------- | ---------------------------------------- |
| `electron`                               | `web/shims/electron.web.ts`              |
| `…libsignal-client/dist/Native.js`       | `web/shims/libsignal-native.web.ts`      |
| `@signalapp/ringrtc`                     | stub (calls unsupported in v1)           |
| `node:v8` (serialize/deserialize)        | identity passthrough                     |
| `node:crypto`                            | `web/shims/node-crypto.web.ts`           |
| `node:fs`(`/promises`)                   | RPC-backed attachment ops / stubs        |
| `node:stream`,`events`,`path`,`util`,…   | browserify polyfills                     |
| `node-fetch`                             | browser `fetch` (+ `/api/proxy`)         |
| `@napi-rs/canvas`, platform natives      | stubs                                    |
| `Buffer`, `process`, `setImmediate`      | injected globals                         |

## Storage layout (server)

`SIGNAL_WEB_DATA` (default `~/.signal-web/`):
- `db/db.sqlite` — SQLCipher database (same schema as desktop; managed by
  `ts/sql`), key in `config.json` (`key`), generated on first run like
  `app/main.main.ts` does.
- `attachments.noindex/`, `temp/`, `drafts/`, … — same layout as desktop
  `userData`, used by the `fs`/attachment namespaces.

## PWA

`web/static/index.html` (adapted from `background.html`),
`manifest.webmanifest`, `web/static/sw.js` (offline shell cache,
cache-first for static, network-only for `/api/*`), icons from
`images/`. Served by the bridge server; HTTPS via reverse proxy in
production (docker-compose example provided).

## Source conventions

- New web code lives in `web/` (browser: `*.web.ts`, server: `*.node.ts`,
  shared: `*.std.ts`) plus `rolldown.web.config.ts` and `scripts/web/`.
- Patches to upstream `ts/**` are kept minimal and guarded; the goal is
  rebase-ability onto future upstream releases.

## Implementation notes (learned the hard way)

- libsignal's own dist files import `./Native.js` **relatively**, so the
  rolldown swap must match on (specifier basename, importer) — a plain
  alias or resolved-path check silently leaves the real loader in the
  bundle with an inert `node-gyp-build`, and every native call becomes a
  no-op Proxy that *looks* like it succeeds.
- `*_init_listener` natives return `void` but accept listener objects;
  they are classified `async` (WS path) since the blocking sync-XHR
  transport cannot service the server's re-entrant `cbreq` frames. The
  runtime also auto-upgrades any sync-classified call carrying callback
  objects, with a console warning.
- `whenWindowVisible()` gates the installer screen on Electron's
  `'activate'` event; the bridge pushes `activate` on every socket
  connect.
- Boot config must layer `config/local-<env>.json` (written by
  `get-expire-time`) or the client believes the build expired in 1970.
- `/bundles-web/*` and HTML/CSS are served `Cache-Control: no-cache`:
  Chrome does not hard-reload-bust dynamically imported modules.
- `graceful-fs` (via `fs-extra`) monkey-patches the fs module at import
  time, which throws on a frozen ESM namespace — both are aliased to a
  browser fs-extra shim.
- `app/OptionalResourceService.main.ts` is ported server-side
  (digest-verified CDN fetch + disk cache); emoji search indexes degrade
  to an empty list if the CDN is unreachable.
- `/api/proxy` only forwards to `*.signal.org`,
  `*.signalusercontent.com`, `*.signalcaptchas.org` over https.

## Known v1 limitations

- No calls (ringrtc stubbed). No spellcheck, tray, auto-update.
- Sync-XHR crypto adds per-call latency; fine on LAN/localhost.
- A single browser session per server data dir (like one desktop install).
- The bridge server is trusted with key material — equivalent to the
  desktop main process, but now it must be *your* server. Self-host only.
