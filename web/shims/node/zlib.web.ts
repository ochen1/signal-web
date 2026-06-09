// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser shim for node:zlib using pako.
 */

import { gzip as _gzip, ungzip, inflate as _inflate, deflate as _deflate, deflateRaw as _deflateRaw, inflateRaw as _inflateRaw, Inflate as PakoInflate, Deflate as PakoDeflate } from 'pako';
import { Buffer } from 'buffer';
import { Transform } from 'readable-stream';

type Callback = (err: Error | null, result?: Buffer) => void;

function toUint8(buf: Buffer | Uint8Array | string): Uint8Array {
  if (typeof buf === 'string') return new TextEncoder().encode(buf);
  if (buf instanceof Uint8Array) return buf;
  return new Uint8Array((buf as unknown as { buffer: ArrayBuffer; byteOffset: number; byteLength: number }).buffer,
    (buf as unknown as { byteOffset: number }).byteOffset,
    (buf as unknown as { byteLength: number }).byteLength);
}

function wrapAsync(fn: (input: Uint8Array) => Uint8Array) {
  return (buf: Buffer | Uint8Array | string, optsOrCallback: unknown, callback?: Callback): void => {
    const cb = typeof optsOrCallback === 'function' ? (optsOrCallback as Callback) : callback;
    if (!cb) return;
    try {
      cb(null, Buffer.from(fn(toUint8(buf))));
    } catch (err) {
      cb(err instanceof Error ? err : new Error(String(err)));
    }
  };
}

function wrapSync(fn: (input: Uint8Array) => Uint8Array) {
  return (buf: Buffer | Uint8Array | string, _opts?: unknown): Buffer => {
    return Buffer.from(fn(toUint8(buf)));
  };
}

export const gzip = wrapAsync(_gzip);
export const gunzip = wrapAsync(ungzip);
export const inflate = wrapAsync(_inflate);
export const deflate = wrapAsync(_deflate);
export const deflateRaw = wrapAsync(_deflateRaw);
export const inflateRaw = wrapAsync(_inflateRaw);

export const gzipSync = wrapSync(_gzip);
export const gunzipSync = wrapSync(ungzip);
export const inflateSync = wrapSync(_inflate);
export const deflateSync = wrapSync(_deflate);
export const deflateRawSync = wrapSync(_deflateRaw);
export const inflateRawSync = wrapSync(_inflateRaw);

/**
 * Streaming (de)compression as a Node Transform, backed by pako's
 * incremental Inflate/Deflate. Signal's backup import pipes the downloaded
 * archive through createGunzip().
 */
type PakoStreaming = {
  push(data: Uint8Array, end?: boolean): void;
  onData: (chunk: Uint8Array) => void;
  onEnd: (status: number) => void;
  err: number;
  msg: string;
};

function makeZlibTransform(
  factory: () => PakoStreaming,
  windowBits?: number
): Transform {
  void windowBits;
  const engine = factory();
  const transform = new Transform({
    transform(chunk: Uint8Array | Buffer, _enc: string, cb: (err?: Error | null) => void) {
      try {
        engine.push(toUint8(chunk as Buffer), false);
        if (engine.err) {
          cb(new Error(`zlib: ${engine.msg || 'stream error'}`));
          return;
        }
        cb();
      } catch (err) {
        cb(err instanceof Error ? err : new Error(String(err)));
      }
    },
    flush(cb: (err?: Error | null) => void) {
      try {
        engine.push(new Uint8Array(0), true);
        if (engine.err) {
          cb(new Error(`zlib: ${engine.msg || 'stream error'}`));
          return;
        }
        cb();
      } catch (err) {
        cb(err instanceof Error ? err : new Error(String(err)));
      }
    },
  });
  engine.onData = (out: Uint8Array) => {
    transform.push(Buffer.from(out));
  };
  return transform;
}

export const createGzip = (): Transform =>
  makeZlibTransform(() => new PakoDeflate({ gzip: true }) as unknown as PakoStreaming);
export const createGunzip = (): Transform =>
  makeZlibTransform(() => new PakoInflate({ windowBits: 15 + 32 }) as unknown as PakoStreaming);
export const createDeflate = (): Transform =>
  makeZlibTransform(() => new PakoDeflate() as unknown as PakoStreaming);
export const createInflate = (): Transform =>
  makeZlibTransform(() => new PakoInflate() as unknown as PakoStreaming);
export const createUnzip = createGunzip;

export const constants = {
  Z_NO_FLUSH: 0,
  Z_PARTIAL_FLUSH: 1,
  Z_SYNC_FLUSH: 2,
  Z_FULL_FLUSH: 3,
  Z_FINISH: 4,
  Z_BLOCK: 5,
  Z_OK: 0,
  Z_STREAM_END: 1,
  Z_NEED_DICT: 2,
  Z_ERRNO: -1,
  Z_STREAM_ERROR: -2,
  Z_DATA_ERROR: -3,
  Z_BUF_ERROR: -5,
  Z_VERSION_ERROR: -6,
  Z_DEFAULT_COMPRESSION: -1,
  Z_BEST_SPEED: 1,
  Z_BEST_COMPRESSION: 9,
  Z_DEFAULT_STRATEGY: 0,
  Z_BINARY: 0,
  Z_TEXT: 1,
  Z_ASCII: 1,
  Z_UNKNOWN: 2,
  Z_DEFLATED: 8,
};

export default {
  gzip, gunzip, inflate, deflate,
  gzipSync, gunzipSync, inflateSync, deflateSync,
  deflateRaw, inflateRaw, deflateRawSync, inflateRawSync,
  createGzip, createGunzip, createDeflate, createInflate, createUnzip,
  constants,
};
