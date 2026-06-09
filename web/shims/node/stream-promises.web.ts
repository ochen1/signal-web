// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser shim for node:stream/promises. Its named `pipeline` / `finished`
 * are the PROMISE forms — distinct from node:stream, whose same-named
 * exports are callback-style. Signal's backup import does
 * `import { pipeline } from 'node:stream/promises'` and awaits it.
 */

import {
  pipeline as _pipeline,
  finished as _finished,
} from 'readable-stream';

export function pipeline(...args: Array<unknown>): Promise<void> {
  return new Promise((resolve, reject) => {
    (_pipeline as (...a: Array<unknown>) => unknown)(
      ...args,
      (err: Error | null) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      }
    );
  });
}

export function finished(stream: unknown, options?: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = (err: Error | null) => {
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    };
    if (options == null) {
      (_finished as (s: unknown, cb: (e: Error | null) => void) => void)(
        stream,
        done
      );
    } else {
      (
        _finished as (
          s: unknown,
          o: unknown,
          cb: (e: Error | null) => void
        ) => void
      )(stream, options, done);
    }
  });
}

export default { pipeline, finished };
