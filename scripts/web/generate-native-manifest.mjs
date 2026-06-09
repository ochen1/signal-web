#!/usr/bin/env node
// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Generates web/generated/native-manifest.json by parsing
 * @signalapp/libsignal-client/dist/Native.js (export list) and
 * @signalapp/libsignal-client/dist/Native.d.ts (return types).
 *
 * Also saves the .d.ts to web/generated/Native.full.d.ts for offline builds.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..', '..');
const outDir = join(repoRoot, 'web', 'generated');
mkdirSync(outDir, { recursive: true });

const require = createRequire(import.meta.url);
const pkgPath = require.resolve('@signalapp/libsignal-client/package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
const libsignalVersion = pkg.version;

// --- 1. Read the installed Native.d.ts ----------------------------------------
const nativeDtsPath = require.resolve('@signalapp/libsignal-client/dist/Native.d.ts');
const nativeDtsContent = readFileSync(nativeDtsPath, 'utf-8');

// Save it for reproducible offline builds
writeFileSync(join(outDir, 'Native.full.d.ts'), nativeDtsContent, 'utf-8');
console.log('Saved Native.full.d.ts');

// --- 2. Parse Native.js for the full export list --------------------------------
const nativeJsPath = require.resolve('@signalapp/libsignal-client/dist/Native.js');
const nativeJsContent = readFileSync(nativeJsPath, 'utf-8');

// The file has: const { A, B, C, ... } = load(...)
const loadMatch = nativeJsContent.match(/const \{([^}]+)\} = load\(/s);
if (!loadMatch) {
  throw new Error('Could not parse destructuring list from Native.js');
}
const rawNames = loadMatch[1]
  .split(',')
  .map(s => s.trim())
  .filter(s => s.length > 0 && /^[A-Za-z_]/.test(s));

console.log(`Found ${rawNames.length} native function names`);

// --- 3. Classify sync/async by inspecting .d.ts return types -------------------
// The .d.ts uses a big `declare const ... = load(...)` with arrow function types.
// Pattern: functionName: (params) => Promise<...> or CancellablePromise<...>
const asyncByReturnType = new Set();
const asyncByParam = new Set();

// Match function signatures in declare const block
// Format: name: (params...) => ReturnType,
const fnTypeRegex = /\b(\w+):\s*\([^)]*\)\s*=>\s*((?:Promise<[^>]+>|CancellablePromise<[^;,]+>))/g;
let m;
while ((m = fnTypeRegex.exec(nativeDtsContent)) !== null) {
  asyncByReturnType.add(m[1]);
}

// Functions whose first param is asyncRuntime (from the source .ts in the repo,
// but they should also appear in the declare block above with Promise returns).
// Do a secondary check for asyncRuntime in params:
const asyncRuntimeRegex = /\b(\w+):\s*\(\s*asyncRuntime\b/g;
while ((m = asyncRuntimeRegex.exec(nativeDtsContent)) !== null) {
  asyncByParam.add(m[1]);
}

// Functions that take callback/listener objects must use the WebSocket
// bridge path even when they return synchronously: the server re-enters
// the browser via cbreq frames, which the blocking sync-XHR path cannot
// service (e.g. *_init_listener taking a ChatListener/ProvisioningListener).
const callbackParamRegex = /\b(\w+):\s*\([^)]*\b\w*[lL]istener\s*:[^)]*\)/g;
while ((m = callbackParamRegex.exec(nativeDtsContent)) !== null) {
  if (m[1] !== 'initLogger') {
    asyncByParam.add(m[1]);
  }
}

console.log(`Async by return type: ${asyncByReturnType.size}`);
console.log(`Async by asyncRuntime param: ${asyncByParam.size}`);

// --- 4. Build the manifest -------------------------------------------------------
const functions = {};
for (const name of rawNames) {
  // Skip the two special bootstrap functions
  if (name === 'registerErrors' || name === 'initLogger') {
    functions[name] = 'sync';
    continue;
  }
  const isAsync =
    asyncByReturnType.has(name) ||
    asyncByParam.has(name) ||
    // Heuristic: known async patterns by prefix/suffix
    name.endsWith('_connect') ||
    name.endsWith('_disconnect') ||
    name.endsWith('_send') ||
    name.endsWith('_send_message') ||
    name.endsWith('_send_raw_grpc') ||
    name.endsWith('_preconnect') ||
    name.includes('Lookup_new') ||
    name.includes('Lookup_complete') ||
    name.includes('SvrBackup') ||
    name.includes('SecureValueRecovery');

  functions[name] = isAsync ? 'async' : 'sync';
}

const manifest = {
  functions,
  version: libsignalVersion,
};

const manifestPath = join(outDir, 'native-manifest.json');
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');

const asyncCount = Object.values(functions).filter(v => v === 'async').length;
const syncCount = Object.values(functions).filter(v => v === 'sync').length;
console.log(`native-manifest.json written: ${syncCount} sync, ${asyncCount} async, version ${libsignalVersion}`);
