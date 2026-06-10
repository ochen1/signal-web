// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Globals prelude — runs before all upstream Signal code in the app bundle.
 * This module is the first import in web/app-entry.web.ts.
 *
 * Sets:
 *  - globalThis.Buffer  (from 'buffer' npm package)
 *  - globalThis.process (browser process shim)
 *  - globalThis.global  = globalThis
 *  - setImmediate / clearImmediate
 */

import { Buffer } from 'buffer';
import processShim from './node/process.web.ts';

// Buffer
if (!('Buffer' in globalThis)) {
  (globalThis as unknown as Record<string, unknown>).Buffer = Buffer;
}

// buffer@6.0.3 ships the capital-I BigUint methods (readBigUInt64BE, …) but
// not Node's lowercase aliases (readBigUint64BE, …), which Signal's byte
// helpers call. Backfill them on the prototype.
{
  const proto = Buffer.prototype as unknown as Record<string, unknown>;
  const aliases: Array<[string, string]> = [
    ['readBigUint64BE', 'readBigUInt64BE'],
    ['readBigUint64LE', 'readBigUInt64LE'],
    ['writeBigUint64BE', 'writeBigUInt64BE'],
    ['writeBigUint64LE', 'writeBigUInt64LE'],
  ];
  for (const [lower, upper] of aliases) {
    if (typeof proto[lower] !== 'function' && typeof proto[upper] === 'function') {
      proto[lower] = proto[upper];
    }
  }
}

// process
if (!('process' in globalThis) || (globalThis as unknown as Record<string, unknown>).process == null) {
  (globalThis as unknown as Record<string, unknown>).process = processShim;
}

// global = globalThis (some libs do `global.something`)
(globalThis as unknown as Record<string, unknown>).global = globalThis;

// setImmediate / clearImmediate polyfill (not in browsers)
if (!('setImmediate' in globalThis)) {
  (globalThis as unknown as Record<string, unknown>).setImmediate = (
    fn: (...args: Array<unknown>) => void,
    ...args: Array<unknown>
  ): ReturnType<typeof setTimeout> => setTimeout(() => fn(...args), 0);

  (globalThis as unknown as Record<string, unknown>).clearImmediate = (
    id: ReturnType<typeof setTimeout>
  ): void => clearTimeout(id);
}

// globalThis.require must remain UNDEFINED in the browser bundle.
// If a module tries to use require() at runtime, it should be fixed by
// adding the proper alias/shim — not by providing a dynamic require.
(globalThis as unknown as Record<string, unknown>).require = undefined;

// Export nothing — this module is imported for side effects only.
export {};
