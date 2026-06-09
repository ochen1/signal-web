# Signal Web

A fork of [Signal Desktop](https://github.com/signalapp/Signal-Desktop)
(v8.13.0) that runs as a **self-hosted web app / PWA** instead of an
Electron app.

![Signal Web rendering the device-link QR screen in Chrome](docs/web/screenshot-qr-link.jpeg)

*The real Signal Desktop UI running in a browser tab: the QR code above
is a live provisioning URI from Signal's production servers, obtained by
the bridge server's libsignal and delivered to the browser over the
bridge's callback channel.*

The Electron main process is replaced by a Node.js **bridge server** that
you host yourself. It keeps the *exact same* storage engine (SQLCipher via
`ts/sql`) and crypto engine (`@signalapp/libsignal-client`, native) as the
desktop app, and exposes both to the browser over a WebSocket/HTTP bridge.
The browser runs the full Signal UI as a Progressive Web App.

> ⚠️ **Security model**: the bridge server plays the role of the Electron
> main process. It holds the database key and performs all libsignal
> operations. Only run it on hardware you trust, for yourself — this is a
> self-hosting project, not a multi-user web service. Anyone with access to
> the bridge port has access to your Signal session.

## Quick start (development)

```bash
pnpm install            # Node 24.15.0 is fetched automatically via pnpm
pnpm run generate       # upstream asset pipeline (protobuf, styles, …)
pnpm run build:web      # browser bundles → bundles-web/
pnpm run start:web      # bridge server → http://localhost:8915
```

Then open <http://localhost:8915>. Use Chrome's install prompt (or
"Add to Home Screen") to install it as a PWA.

Configuration (environment variables):

| variable           | default          | meaning                                  |
| ------------------ | ---------------- | ---------------------------------------- |
| `PORT`             | `8915`           | bridge server port                       |
| `SIGNAL_WEB_DATA`  | `~/.signal-web`  | data dir (DB, attachments, settings)     |
| `SIGNAL_ENV`       | `production`     | Signal service endpoints (or `staging`)  |
| `SIGNAL_WEB_LOCALE`| `en`             | UI locale                                |

## Quick start (Docker)

```bash
docker compose up -d
open http://localhost:8915
```

Data persists in the `signal-web-data` volume. For anything beyond
localhost, terminate TLS in front (the PWA and parts of WebCrypto require a
secure context) and proxy WebSockets for `/api/bridge`.

## How it works

See [docs/web/ARCHITECTURE.md](docs/web/ARCHITECTURE.md) for the full
design. The short version:

- Upstream's main-window app ships as a single "preload" bundle; we rebuild
  that same code for the browser (`rolldown.web.config.ts`) with shims for
  `electron`, Node builtins and native modules.
- **Storage bridge** — the renderer's existing SQL IPC contract
  (`sql-channel:read`/`write`) is carried over a WebSocket to the server,
  which runs upstream's real `ts/sql` worker pool on `@signalapp/sqlcipher`.
- **Crypto bridge** — libsignal's JS classes run in the browser, but the
  flat native API (`dist/Native.js`, ~577 functions) is swapped for an RPC
  proxy: synchronous calls use a sync bridge endpoint, async calls share
  the WebSocket, opaque native values travel as handles, and protocol
  store callbacks re-enter the browser mid-call.
- **Network** — chat connections to Signal's servers are made by libsignal
  *on the server* (a consequence of the crypto bridge), so the browser
  needs no CORS exceptions; plain HTTP (CDN, …) goes through an
  allowlisted `/api/proxy`.

## Status

Verified working (Chrome, June 2026):

- ✅ Full Signal Desktop UI bundle (~18 MB) evaluates and boots in the
  browser with **zero console errors**
- ✅ **Storage bridge**: the renderer's real `ts/sql` calls run against
  SQLCipher on the server (all 1720 schema migrations apply)
- ✅ **Crypto bridge**: libsignal key generation, signing and
  verification round-trip from browser JS to the native library
  (sync-XHR path) — `PublicKey_Verify` returns `true` for a browser-made
  `PrivateKey_Sign`
- ✅ **Live provisioning**: the device-link screen shows a real QR code
  from `chat.signal.org` (chat socket terminates on the bridge server;
  `ProvisioningListener` callbacks re-enter the browser over the
  WebSocket)
- ✅ **PWA**: manifest + icons + service worker; the app shell loads
  offline (boot then reports the bridge is unreachable)
- ✅ Bridge smoke test: `pnpm run smoke:web` (5/5)

## Limitations

- 🚫 Calls (voice/video) are stubbed out (`@signalapp/ringrtc` is native).
- 🚫 Spellcheck, tray icon, OS notification actions, auto-update: N/A.
- ✅ **Filesystem bridge**: the link-and-sync backup archive streams
  CDN → browser → server disk → DB through a handle-based `fs` namespace
  (chunked, with backpressure); general attachment streaming reuses the
  same primitives.
- ⚠️ One browser profile ↔ one server data dir, like one desktop install.
- See docs/web/ARCHITECTURE.md "Known v1 limitations" for the full list.

## Upstream

This fork tracks Signal Desktop `v8.13.0`. Upstream's README is
[README.md](README.md); upstream license (AGPL-3.0-only) applies.
