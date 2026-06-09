// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser shim for node:stream, node:stream/promises, and node:stream/web.
 * Delegates to 'readable-stream' package for Node-compat streams.
 */

import {
  Readable,
  Writable,
  Transform,
  PassThrough,
  Duplex,
  pipeline as _pipeline,
  finished as _finished,
} from 'readable-stream';

// Re-export Stream class (readable-stream may not have it)
export const Stream = Readable;

export { Readable, Writable, Transform, PassThrough, Duplex };
export { _pipeline as pipeline, _finished as finished };

export default _pipeline;

export const promises = {
  pipeline: (...args: Array<unknown>): Promise<void> => {
    return new Promise((resolve, reject) => {
      (_pipeline as Function)(...args, (err: Error | null) => {
        if (err) reject(err);
        else resolve();
      });
    });
  },
  finished: (stream: unknown, options?: unknown): Promise<void> => {
    return new Promise((resolve, reject) => {
      (_finished as Function)(stream, options, (err: Error | null) => {
        if (err) reject(err);
        else resolve();
      });
    });
  },
};

// stream/web — use browser globals
export const ReadableStreamWeb = (globalThis as unknown as Record<string, unknown>).ReadableStream;
export const WritableStreamWeb = (globalThis as unknown as Record<string, unknown>).WritableStream;
export const TransformStreamWeb = (globalThis as unknown as Record<string, unknown>).TransformStream;
