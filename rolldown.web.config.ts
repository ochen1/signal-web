// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Rolldown config for the Signal Web browser bundle.
 * Mirrors rolldown.config.ts (upstream) but targets platform 'browser',
 * substitutes shims for electron/node/* and native packages, and outputs
 * ES modules to bundles-web/.
 *
 * Build with: rolldown -c rolldown.web.config.ts
 * Invoked by: pnpm run build:web  (which also regenerates the native shim first)
 */

import { join, resolve, relative } from 'node:path';
import { defineConfig } from 'rolldown';
import { transform } from 'oxc-transform';

const ROOT = resolve(__dirname);

/** Paths of our shim files (absolute). */
function shim(relPath: string): string {
  return join(ROOT, 'web/shims', relPath);
}

/** Node builtin names (bare and node: prefixed) → shim path */
const NODE_BUILTINS: Array<[string | RegExp, string]> = [
  // crypto
  ['crypto', shim('node/crypto.web.ts')],
  ['node:crypto', shim('node/crypto.web.ts')],

  // fs
  ['fs', shim('node/fs.web.ts')],
  ['node:fs', shim('node/fs.web.ts')],
  ['fs/promises', shim('node/fs.web.ts')],
  ['node:fs/promises', shim('node/fs.web.ts')],

  // path → path-browserify
  ['path', 'path-browserify'],
  ['node:path', 'path-browserify'],

  // stream
  ['stream', shim('node/stream.web.ts')],
  ['node:stream', shim('node/stream.web.ts')],
  ['stream/promises', shim('node/stream-promises.web.ts')],
  ['node:stream/promises', shim('node/stream-promises.web.ts')],
  ['stream/web', shim('node/stream.web.ts')],
  ['node:stream/web', shim('node/stream.web.ts')],

  // events
  ['events', 'events'],
  ['node:events', 'events'],

  // util
  ['util', shim('node/util.web.ts')],
  ['node:util', shim('node/util.web.ts')],

  // url
  ['url', shim('node/url.web.ts')],
  ['node:url', shim('node/url.web.ts')],

  // querystring
  ['querystring', shim('node/querystring.web.ts')],
  ['node:querystring', shim('node/querystring.web.ts')],

  // os
  ['os', shim('node/os.web.ts')],
  ['node:os', shim('node/os.web.ts')],

  // v8
  ['v8', shim('node/v8.web.ts')],
  ['node:v8', shim('node/v8.web.ts')],

  // zlib
  ['zlib', shim('node/zlib.web.ts')],
  ['node:zlib', shim('node/zlib.web.ts')],

  // buffer
  ['buffer', 'buffer'],
  ['node:buffer', 'buffer'],

  // string_decoder
  ['string_decoder', 'string_decoder'],
  ['node:string_decoder', 'string_decoder'],

  // assert
  ['assert', shim('node/assert.web.ts')],
  ['node:assert', shim('node/assert.web.ts')],

  // timers
  ['timers', shim('node/timers.web.ts')],
  ['node:timers', shim('node/timers.web.ts')],
  ['timers/promises', shim('node/timers.web.ts')],
  ['node:timers/promises', shim('node/timers.web.ts')],

  // process
  ['process', shim('node/process.web.ts')],
  ['node:process', shim('node/process.web.ts')],

  // dns/promises
  ['dns/promises', shim('node/throwing-stub.web.ts')],
  ['node:dns/promises', shim('node/throwing-stub.web.ts')],

  // Throwing stubs (node-only, unreachable in browser UI flow)
  ['worker_threads', shim('node/throwing-stub.web.ts')],
  ['node:worker_threads', shim('node/throwing-stub.web.ts')],
  ['child_process', shim('node/throwing-stub.web.ts')],
  ['node:child_process', shim('node/throwing-stub.web.ts')],
  ['net', shim('node/throwing-stub.web.ts')],
  ['node:net', shim('node/throwing-stub.web.ts')],
  ['tls', shim('node/throwing-stub.web.ts')],
  ['node:tls', shim('node/throwing-stub.web.ts')],
  ['dns', shim('node/throwing-stub.web.ts')],
  ['node:dns', shim('node/throwing-stub.web.ts')],
  ['http', shim('node/throwing-stub.web.ts')],
  ['node:http', shim('node/throwing-stub.web.ts')],
  ['https', shim('node/throwing-stub.web.ts')],
  ['node:https', shim('node/throwing-stub.web.ts')],
  ['http2', shim('node/throwing-stub.web.ts')],
  ['node:http2', shim('node/throwing-stub.web.ts')],
  ['vm', shim('node/throwing-stub.web.ts')],
  ['node:vm', shim('node/throwing-stub.web.ts')],
  ['module', shim('node/throwing-stub.web.ts')],
  ['node:module', shim('node/throwing-stub.web.ts')],
  ['perf_hooks', shim('node/throwing-stub.web.ts')],
  ['node:perf_hooks', shim('node/throwing-stub.web.ts')],
  ['tty', shim('node/throwing-stub.web.ts')],
  ['node:tty', shim('node/throwing-stub.web.ts')],
  ['readline', shim('node/throwing-stub.web.ts')],
  ['node:readline', shim('node/throwing-stub.web.ts')],
  ['repl', shim('node/throwing-stub.web.ts')],
  ['node:repl', shim('node/throwing-stub.web.ts')],
  ['cluster', shim('node/throwing-stub.web.ts')],
  ['node:cluster', shim('node/throwing-stub.web.ts')],
  ['domain', shim('node/throwing-stub.web.ts')],
  ['node:domain', shim('node/throwing-stub.web.ts')],
  ['dgram', shim('node/throwing-stub.web.ts')],
  ['node:dgram', shim('node/throwing-stub.web.ts')],
  ['wasi', shim('node/throwing-stub.web.ts')],
  ['node:wasi', shim('node/throwing-stub.web.ts')],
  ['inspector', shim('node/throwing-stub.web.ts')],
  ['node:inspector', shim('node/throwing-stub.web.ts')],
  ['constants', shim('node/throwing-stub.web.ts')],
  ['node:constants', shim('node/throwing-stub.web.ts')],
  ['async_hooks', shim('node/throwing-stub.web.ts')],
  ['node:async_hooks', shim('node/throwing-stub.web.ts')],
  ['diagnostics_channel', shim('node/throwing-stub.web.ts')],
  ['node:diagnostics_channel', shim('node/throwing-stub.web.ts')],
  ['trace_events', shim('node/throwing-stub.web.ts')],
  ['node:trace_events', shim('node/throwing-stub.web.ts')],
];

/** Third-party packages that should map to inert stubs */
const INERT_PACKAGES: Array<string> = [
  '@napi-rs/canvas',
  'fs-xattr',
  'mac-screen-capture-permissions',
  '@indutny/mac-screen-share',
  '@indutny/simple-windows-notifications',
  '@signalapp/windows-ucv',
  '@signalapp/mute-state-change',
  'original-fs',
  'mocha',
  'sass',
  'node-gyp-build',
  'proxy-agent',
  'https-proxy-agent',
  'socks-proxy-agent',
  'fsevents',
];

// Build the alias map for rolldown resolve.alias
const aliasEntries: Record<string, string> = {};

// electron → electron shim
aliasEntries['electron'] = shim('electron.web.ts');

// node-fetch → node-fetch shim
aliasEntries['node-fetch'] = shim('node-fetch.web.ts');

// Force a single, modern `buffer` (6.0.3). A transitive dep pulls in
// buffer@5.2.1, whose Buffer lacks readBigUint64BE/readBigInt64BE — used by
// libsignal's byte helpers (device createdAt, feature-flag bucketing).
aliasEntries['buffer'] = join(
  ROOT,
  'node_modules/.pnpm/buffer@6.0.3/node_modules/buffer/index.js'
);

// fs-extra / graceful-fs → browser fs-extra shim (graceful-fs would try to
// monkey-patch the frozen fs shim namespace at import time)
aliasEntries['fs-extra'] = shim('fs-extra.web.ts');
aliasEntries['graceful-fs'] = shim('fs-extra.web.ts');

// ringrtc → ringrtc shim
aliasEntries['@signalapp/ringrtc'] = shim('ringrtc.web.ts');

// node builtins
for (const [id, target] of NODE_BUILTINS) {
  if (typeof id === 'string') {
    aliasEntries[id] = target;
  }
}

// inert stubs
for (const pkg of INERT_PACKAGES) {
  aliasEntries[pkg] = shim('inert.web.ts');
}

// devtools alias → empty
aliasEntries['./phase0-devtools.node.ts'] = shim('empty.web.ts');
// Also absolute path resolution
aliasEntries[join(ROOT, 'ts/windows/main/phase0-devtools.node.ts')] = shim('empty.web.ts');

// preload_test → empty (uses fast-glob and dynamic requires)
aliasEntries['./preload_test.preload.ts'] = shim('empty.web.ts');
aliasEntries[join(ROOT, 'ts/windows/main/preload_test.preload.ts')] = shim('empty.web.ts');

// react-devtools-core → inert (only required in dev mode)
aliasEntries['react-devtools-core'] = shim('inert.web.ts');

/**
 * Upstream ts/** files that must be swapped wholesale for the web. Aliases
 * match import *specifiers*, so relative imports from arbitrary depths
 * (e.g. '../util/rotatingPinoDest.node.ts') need suffix matching instead.
 */
const FILE_REMAPS: Array<[suffix: string, target: string]> = [
  // file-based pino log rotation → console + ring buffer
  ['util/rotatingPinoDest.node.ts', shim('rotating-pino-dest.web.ts')],
  // attachment:// URL builder → relative /api/attachment HTTP URL builder.
  // Suffix is the bare filename (no `util/`) because sibling modules import it
  // as `./getLocalAttachmentUrl.std.ts`.
  ['getLocalAttachmentUrl.std.ts', shim('getLocalAttachmentUrl.web.ts')],
];

const fileRemapPlugin = {
  name: 'web-file-remap',
  resolveId(id: string) {
    for (const [suffix, target] of FILE_REMAPS) {
      if (id.endsWith(suffix)) {
        return target;
      }
    }
    return null;
  },
};

// @signalapp/sqlcipher → inert (sql runs on server only)
aliasEntries['@signalapp/sqlcipher'] = shim('inert.web.ts');

const isProd = false; // web build is always dev for now

/** Plugin that replaces process.env.NODE_ENV in non-json files outside app/ */
const nodeEnvPlugin = {
  name: 'NODE_ENV',
  transform(code: string, id: string) {
    if (id.endsWith('.json')) {
      return;
    }
    const rel = relative(ROOT, id);
    if (rel.startsWith('app')) {
      return;
    }
    return transform(id, code, {
      define: {
        'process.env.NODE_ENV': '"development"',
      },
      sourcemap: true,
    });
  },
};

/**
 * Plugin to remap libsignal's RELATIVE Native.js import to our generated shim.
 * libsignal's dist/index.js and friends do:
 *   import Native from './Native.js'
 * which resolves to an absolute path ending with 'libsignal-client/dist/Native.js'.
 * We intercept at the resolvedId level.
 */
const libsignalNativePlugin = {
  name: 'libsignal-native-remap',
  resolveId(id: string, importer: string | undefined) {
    // libsignal's own files import './Native.js' RELATIVELY, so the hook
    // sees the raw specifier — match on (specifier basename, importer).
    const isNativeSpecifier =
      id === './Native.js' ||
      id === './Native' ||
      id.endsWith('/Native.js') ||
      id.endsWith('libsignal-client/dist/Native');
    const fromLibsignal =
      importer != null && importer.includes('@signalapp/libsignal-client');
    if (isNativeSpecifier && (fromLibsignal || id.includes('libsignal-client'))) {
      return join(ROOT, 'web/generated/native-shim.web.ts');
    }
    return null;
  },
};

const commonTransform = {
  jsx: 'react-jsx' as const,
  define: {
    'process.env.IS_BUNDLED': 'true',
  },
};

// Boot bundle: boots.web.ts → bundles-web/boot.js
// The dynamic import('/bundles-web/app.js') must be left as-is (external URL).
const bootConfig = {
  input: join(ROOT, 'web/boot/boot.web.ts'),
  platform: 'browser' as const,
  transform: commonTransform,
  plugins: [
    nodeEnvPlugin,
    libsignalNativePlugin,
    fileRemapPlugin,
    {
      name: 'external-bundles-web',
      // Leave /bundles-web/* dynamic imports as runtime URLs
      resolveId(id: string) {
        if (id.startsWith('/bundles-web/')) {
          return { id, external: true };
        }
        return null;
      },
    },
  ],
  resolve: {
    alias: aliasEntries,
    // Ensure .ts files resolve before .js
    extensions: ['.ts', '.tsx', '.mts', '.js', '.jsx', '.mjs', '.json'],
  },
  output: {
    file: join(ROOT, 'bundles-web/boot.js'),
    format: 'es' as const,
    sourcemap: true,
    generatedCode: {
      symbols: false,
    },
  },
  watch: {
    clearScreen: false,
  },
};

// App bundle: web/app-entry.web.ts → bundles-web/app.js
// Bundles the Signal preload + all shims as a single ES file.
const appConfig = {
  input: join(ROOT, 'web/app-entry.web.ts'),
  platform: 'browser' as const,
  transform: commonTransform,
  plugins: [
    nodeEnvPlugin,
    libsignalNativePlugin,
    fileRemapPlugin,
  ],
  resolve: {
    alias: aliasEntries,
    extensions: ['.ts', '.tsx', '.mts', '.js', '.jsx', '.mjs', '.json'],
  },
  output: {
    dir: join(ROOT, 'bundles-web'),
    entryFileNames: 'app.js',
    format: 'es' as const,
    // Single file preferred; if rolldown errors on dynamic imports inside ts/**,
    // allow chunks under bundles-web/chunks/
    codeSplitting: true,
    chunkFileNames: 'chunks/[name]-[hash].js',
    sourcemap: true,
    generatedCode: {
      symbols: false,
    },
  },
  watch: {
    clearScreen: false,
  },
};

export default defineConfig([bootConfig, appConfig]);
