# Signal Web — Shims & Build Notes

## Aliases (rolldown.web.config.ts)

| Import specifier | Maps to |
|---|---|
| `electron` | `web/shims/electron.web.ts` |
| `node-fetch` | `web/shims/node-fetch.web.ts` |
| `@signalapp/ringrtc` | `web/shims/ringrtc.web.ts` |
| `@signalapp/sqlcipher` | `web/shims/inert.web.ts` (SQL runs server-side) |
| `@napi-rs/canvas` | `web/shims/inert.web.ts` |
| `fs-xattr` | `web/shims/inert.web.ts` |
| `mac-screen-capture-permissions` | `web/shims/inert.web.ts` |
| `@indutny/mac-screen-share` | `web/shims/inert.web.ts` |
| `@indutny/simple-windows-notifications` | `web/shims/inert.web.ts` |
| `@signalapp/windows-ucv` | `web/shims/inert.web.ts` |
| `@signalapp/mute-state-change` | `web/shims/inert.web.ts` |
| `original-fs` | `web/shims/inert.web.ts` |
| `mocha` | `web/shims/inert.web.ts` |
| `sass` | `web/shims/inert.web.ts` |
| `node-gyp-build` | `web/shims/inert.web.ts` |
| `proxy-agent` / `https-proxy-agent` / `socks-proxy-agent` | `web/shims/inert.web.ts` |
| `fsevents` | `web/shims/inert.web.ts` |
| `react-devtools-core` | `web/shims/inert.web.ts` |
| `crypto` / `node:crypto` | `web/shims/node/crypto.web.ts` |
| `fs` / `node:fs` / `fs/promises` / `node:fs/promises` | `web/shims/node/fs.web.ts` |
| `path` / `node:path` | `path-browserify` (npm) |
| `stream` / `node:stream` (+ `/promises` + `/web`) | `web/shims/node/stream.web.ts` |
| `events` / `node:events` | `events` (npm) |
| `util` / `node:util` | `web/shims/node/util.web.ts` |
| `url` / `node:url` | `web/shims/node/url.web.ts` |
| `querystring` / `node:querystring` | `web/shims/node/querystring.web.ts` |
| `os` / `node:os` | `web/shims/node/os.web.ts` |
| `v8` / `node:v8` | `web/shims/node/v8.web.ts` |
| `zlib` / `node:zlib` | `web/shims/node/zlib.web.ts` |
| `buffer` / `node:buffer` | `buffer` (npm) |
| `string_decoder` / `node:string_decoder` | `string_decoder` (npm) |
| `assert` / `node:assert` | `web/shims/node/assert.web.ts` |
| `timers` / `node:timers` (+ `/promises`) | `web/shims/node/timers.web.ts` |
| `process` / `node:process` | `web/shims/node/process.web.ts` |
| `worker_threads`, `child_process`, `net`, `tls`, `dns`, `dns/promises`, `http`, `https`, `http2`, `vm`, `module`, `perf_hooks`, `tty`, `readline`, `repl`, `cluster`, `domain`, `dgram`, `wasi`, `inspector`, `constants`, `async_hooks`, `diagnostics_channel`, `trace_events` | `web/shims/node/throwing-stub.web.ts` |
| `ts/windows/main/phase0-devtools.node.ts` | `web/shims/empty.web.ts` |
| `ts/windows/main/preload_test.preload.ts` | `web/shims/empty.web.ts` |

## resolveId plugin (rolldown.web.config.ts)

`libsignal-native-remap` plugin catches resolved IDs ending with
`@signalapp/libsignal-client/dist/Native.js` (relative `./Native.js` imports
within libsignal) and remaps them to `web/generated/native-shim.web.ts`.
This is the key crypto bridge: libsignal's JS API loads unchanged, only
`Native.js` (the node addon loader) is replaced by the RPC proxy.

## Files Created

- `rolldown.web.config.ts` — build config (two configs: boot + app)
- `web/app-entry.web.ts` — app bundle entry point
- `web/static/index.html` — browser HTML adapted from background.html
- `web/shims/globals-prelude.web.ts` — installs Buffer, process, global, setImmediate
- `web/shims/node/process.web.ts` — browser process object
- `web/shims/node/crypto.web.ts` — crypto using @noble/hashes + @noble/ciphers
- `web/shims/node/fs.web.ts` — throws SignalWebFsUnsupported
- `web/shims/node/stream.web.ts` — delegates to readable-stream
- `web/shims/node/util.web.ts` — promisify, inspect, types, parseArgs, etc.
- `web/shims/node/url.web.ts` — delegates to globalThis.URL/URLSearchParams
- `web/shims/node/os.web.ts` — navigator-based OS detection
- `web/shims/node/v8.web.ts` — identity serialize/deserialize + stubs
- `web/shims/node/timers.web.ts` — passthrough + timers/promises
- `web/shims/node/querystring.web.ts` — URLSearchParams-based
- `web/shims/node/assert.web.ts` — minimal assertion shim
- `web/shims/node/zlib.web.ts` — pako-based gzip/inflate/deflate
- `web/shims/node/throwing-stub.web.ts` — stubs for node-only modules
- `web/shims/ringrtc.web.ts` — inert ringrtc with correct enum values
- `web/shims/node-fetch.web.ts` — fetch wrapper with /api/proxy rewrite
- `web/shims/fetch-globals.web.ts` — re-exports browser globals
- `web/shims/inert.web.ts` — Proxy-based no-op for native packages
- `web/shims/empty.web.ts` — empty module for devtools/test aliases

## Dependencies Added (devDependencies)

| Package | Purpose |
|---|---|
| `path-browserify` | node:path polyfill |
| `readable-stream` | node:stream polyfill |
| `events` | node:events polyfill |
| `@noble/hashes` | crypto: SHA-256/512/1, MD5, HMAC |
| `@noble/ciphers` | crypto: AES-256-GCM/CBC/CTR |
| `pako` | zlib: gzip/inflate/deflate |
| `string_decoder` | node:string_decoder polyfill |

## Upstream Files Modified

### package.json
- Added `"build:web": "pnpm exec node scripts/web/generate-native-shim.mjs && rolldown -c rolldown.web.config.ts"` to scripts

### web/shims/electron.web.ts
- Added `export const net = { ... }` — electron.net stub for ts/util/dns.node.ts
  (which checks `electron.net` for custom DNS resolution)

No other upstream `ts/**` files were patched. Everything is handled via aliases.

## Runtime Risks (next phase)

### Critical
- **node:v8 identity shim**: `serialize`/`deserialize` are identity functions. The
  bridge server must accept raw JS values (via MessagePack) and re-serialize with
  real v8 before calling MainSQL. **Any bridge server that expects actual v8 Buffers
  will break.**
- **Sync XHR crypto bridge**: All libsignal native calls block on XHR to
  `/api/bridge/sync`. High-latency will block the UI thread.
- **electron.net.resolveHost**: Returns rejected promise. Code in ts/util/dns.node.ts
  that calls this will fall through to its fallback DNS path. Test this.

### Medium
- **calls/ringrtc**: All calling methods throw `Error: ringrtc shim: X() is not
  supported in Signal Web v1`. The calling UI will show errors, but messaging
  should be unaffected.
- **fs shim**: All filesystem operations throw `SignalWebFsUnsupported`. Attachment
  operations must go through the bridge `fs` namespace (server-side). Any code
  that directly calls `readFile` etc. will fail at runtime.
- **google-libphonenumber eval**: The bundled libphonenumber uses `eval()` for strict
  mode detection. Browser CSP with `script-src 'self'` (without `unsafe-eval`)
  will break phone number parsing. The bridge server's CSP headers must allow
  `'unsafe-eval'` OR the libphonenumber version must be upgraded.

### Low
- **Proxy-based inert stubs**: Properties on `@napi-rs/canvas`, `@signalapp/mute-state-change`,
  etc. return Proxy objects. Code that `instanceof`-checks them will fail silently.
- **stream/web globals**: `ReadableStreamWeb` re-exports the globalThis.ReadableStream
  without checking for existence. Will be undefined in very old browsers.
- **Sync timers shim**: `setImmediate`/`clearImmediate` delegate to `setTimeout(0)`,
  which is slightly slower than microtasks. No correctness issue.

## Known Warnings in Build Output

1. `[EVAL]` from google-libphonenumber (3x) — in upstream library, not our code
2. `[INEFFECTIVE_DYNAMIC_IMPORT]` for inert.web.ts — informational, not functional
3. `[IMPORT_IS_UNDEFINED]` for mute-state-change properties — they're inert stubs,
   this is expected
