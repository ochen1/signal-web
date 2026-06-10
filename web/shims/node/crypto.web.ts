// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser-compatible shim for node:crypto.
 * Uses @noble/hashes, @noble/ciphers, and globalThis.crypto (WebCrypto).
 */

import { sha256, sha224 } from '@noble/hashes/sha2.js';
import { sha512, sha384 } from '@noble/hashes/sha2.js';
import { sha1, md5 } from '@noble/hashes/legacy.js';
import { hmac } from '@noble/hashes/hmac.js';
import { gcm, ctr, cbc } from '@noble/ciphers/aes.js';
import { Buffer } from 'buffer';
import { Transform } from 'readable-stream';

// Re-export webcrypto for code that does `const { webcrypto } = require('crypto')`
export const webcrypto = globalThis.crypto;

export function randomBytes(size: number): Buffer {
  const bytes = new Uint8Array(size);
  globalThis.crypto.getRandomValues(bytes);
  return Buffer.from(bytes);
}

export function randomFillSync<T extends NodeJS.ArrayBufferView>(buffer: T, offset?: number, size?: number): T {
  const view = new Uint8Array(
    (buffer as unknown as { buffer: ArrayBuffer }).buffer,
    (buffer as unknown as { byteOffset: number }).byteOffset,
    (buffer as unknown as { byteLength: number }).byteLength
  );
  const start = offset ?? 0;
  const len = size ?? view.byteLength - start;
  const slice = new Uint8Array(view.buffer, view.byteOffset + start, len);
  globalThis.crypto.getRandomValues(slice);
  return buffer;
}

export function randomUUID(): string {
  return globalThis.crypto.randomUUID();
}

// node:crypto.randomInt — uniform integer in [min, max) (or [0, max) with
// one arg). Used by generateRegistrationId() during linking. Rejection
// sampling keeps the distribution uniform.
export function randomInt(
  minOrMax: number,
  maybeMax?: number,
  callback?: (err: Error | null, value?: number) => void
): number | void {
  const min = maybeMax === undefined ? 0 : minOrMax;
  const max = maybeMax === undefined ? minOrMax : maybeMax;

  const run = (): number => {
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max)) {
      throw new TypeError('randomInt: args must be safe integers');
    }
    const range = max - min;
    if (range <= 0) {
      throw new RangeError('randomInt: max must be greater than min');
    }
    // Draw 6 random bytes (48 bits) and reject the non-uniform tail.
    const bytes = new Uint8Array(6);
    const limit = 2 ** 48;
    const maxUniform = limit - (limit % range);
    let value: number;
    do {
      globalThis.crypto.getRandomValues(bytes);
      value = 0;
      for (let i = 0; i < 6; i += 1) {
        value = value * 256 + bytes[i];
      }
    } while (value >= maxUniform);
    return min + (value % range);
  };

  if (typeof callback === 'function') {
    try {
      callback(null, run());
    } catch (error) {
      callback(error as Error);
    }
    return undefined;
  }
  return run();
}

// Hash functions
const HASH_MAP: Record<string, (...args: unknown[]) => unknown> = {
  'sha256': sha256,
  'sha-256': sha256,
  'SHA256': sha256,
  'SHA-256': sha256,
  'sha512': sha512,
  'sha-512': sha512,
  'SHA512': sha512,
  'SHA-512': sha512,
  'sha1': sha1,
  'sha-1': sha1,
  'SHA1': sha1,
  'SHA-1': sha1,
  'md5': md5,
  'MD5': md5,
};

class HashShim {
  private _hashFn: (data: Uint8Array) => Uint8Array;
  private _chunks: Array<Uint8Array> = [];

  constructor(algorithm: string) {
    const fn = HASH_MAP[algorithm.toLowerCase()] as ((data: Uint8Array) => Uint8Array) | undefined;
    if (!fn) {
      throw new Error(`crypto shim: unsupported hash algorithm: ${algorithm}`);
    }
    this._hashFn = fn;
  }

  update(data: string | Buffer | Uint8Array, _encoding?: string): this {
    if (typeof data === 'string') {
      this._chunks.push(new TextEncoder().encode(data));
    } else {
      this._chunks.push(data instanceof Uint8Array ? data : new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    }
    return this;
  }

  digest(encoding?: string): Buffer | string {
    const total = this._chunks.reduce((sum, c) => sum + c.length, 0);
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of this._chunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    const result = Buffer.from(this._hashFn(merged));
    if (encoding === 'hex') return result.toString('hex');
    if (encoding === 'base64') return result.toString('base64');
    return result;
  }
}

export function createHash(algorithm: string): HashShim {
  return new HashShim(algorithm);
}

class HmacShim {
  private _chunks: Array<Uint8Array> = [];
  private _key: Uint8Array;
  private _algorithm: string;

  constructor(algorithm: string, key: string | Buffer | Uint8Array) {
    this._algorithm = algorithm.toLowerCase();
    if (typeof key === 'string') {
      this._key = new TextEncoder().encode(key);
    } else {
      this._key = key instanceof Uint8Array ? key : new Uint8Array(key.buffer, key.byteOffset, key.byteLength);
    }
  }

  update(data: string | Buffer | Uint8Array, _encoding?: string): this {
    if (typeof data === 'string') {
      this._chunks.push(new TextEncoder().encode(data));
    } else {
      this._chunks.push(data instanceof Uint8Array ? data : new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    }
    return this;
  }

  digest(encoding?: string): Buffer | string {
    const total = this._chunks.reduce((sum, c) => sum + c.length, 0);
    const merged = new Uint8Array(total);
    let off = 0;
    for (const c of this._chunks) { merged.set(c, off); off += c.length; }
    const hashFn = this._algorithm === 'sha512' || this._algorithm === 'sha-512' ? sha512 : sha256;
    const mac = hmac(hashFn, this._key, merged);
    const result = Buffer.from(mac);
    if (encoding === 'hex') return result.toString('hex');
    if (encoding === 'base64') return result.toString('base64');
    return result;
  }
}

export function createHmac(algorithm: string, key: string | Buffer | Uint8Array): HmacShim {
  return new HmacShim(algorithm, key);
}

export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

// Cipher/decipher shims using @noble/ciphers.
//
// These extend Transform so they work both ways Signal uses them:
//   - directly: cipher.update(buf); cipher.final()
//   - as a pipeline stage: pipeline(src, createDecipheriv(...), dst)
// @noble's AES is one-shot (GCM needs the whole input + tag for the auth
// check), so we buffer all input and run the cipher on flush. For a
// self-hosted single-user tool this in-memory cost is acceptable.
function toBytes(data: Buffer | Uint8Array | string): Uint8Array {
  if (typeof data === 'string') {
    return new TextEncoder().encode(data);
  }
  return data instanceof Uint8Array
    ? data
    : new Uint8Array(
        (data as Buffer).buffer,
        (data as Buffer).byteOffset,
        (data as Buffer).byteLength
      );
}

class CipherShim extends Transform {
  protected _algorithm: string;
  protected _key: Uint8Array;
  protected _iv: Uint8Array;
  protected _chunks: Array<Uint8Array> = [];
  protected _authTagLength: number;
  protected _encrypt = true;
  protected _authTag: Uint8Array | undefined;
  #computedTag: Uint8Array | undefined;

  constructor(algorithm: string, key: Buffer | Uint8Array, iv: Buffer | Uint8Array) {
    super();
    this._algorithm = algorithm.toLowerCase();
    this._key = toBytes(key);
    this._iv = toBytes(iv);
    this._authTagLength = 16;
  }

  #merged(): Uint8Array {
    const total = this._chunks.reduce((sum, c) => sum + c.length, 0);
    const merged = new Uint8Array(total);
    let off = 0;
    for (const c of this._chunks) {
      merged.set(c, off);
      off += c.length;
    }
    return merged;
  }

  protected _process(): Buffer {
    const merged = this.#merged();
    try {
      if (this._algorithm === 'aes-256-gcm') {
        const cipher = gcm(this._key, this._iv);
        if (this._encrypt) {
          // noble appends the 16-byte tag; split it so getAuthTag() works.
          const out = cipher.encrypt(merged);
          this.#computedTag = out.slice(out.length - this._authTagLength);
          return Buffer.from(out.slice(0, out.length - this._authTagLength));
        }
        let ciphertext = merged;
        if (this._authTag) {
          ciphertext = new Uint8Array(merged.length + this._authTag.length);
          ciphertext.set(merged);
          ciphertext.set(this._authTag, merged.length);
        }
        return Buffer.from(cipher.decrypt(ciphertext));
      }
      if (this._algorithm === 'aes-256-ctr') {
        const cipher = ctr(this._key, this._iv);
        return Buffer.from(this._encrypt ? cipher.encrypt(merged) : cipher.decrypt(merged));
      }
      if (this._algorithm === 'aes-256-cbc' || this._algorithm === 'aes-128-cbc') {
        const cipher = cbc(this._key, this._iv);
        return Buffer.from(this._encrypt ? cipher.encrypt(merged) : cipher.decrypt(merged));
      }
    } catch (e) {
      throw new Error(`crypto shim: ${this._algorithm} failed: ${e}`);
    }
    throw new Error(`crypto shim: unsupported cipher: ${this._algorithm}`);
  }

  // --- direct API ---
  update(data: Buffer | Uint8Array | string, _inputEncoding?: string, _outputEncoding?: string): Buffer {
    this._chunks.push(toBytes(data));
    return Buffer.alloc(0);
  }

  final(_encoding?: string): Buffer {
    return this._process();
  }

  getAuthTag(): Buffer {
    if (this.#computedTag == null) {
      throw new Error('crypto shim: getAuthTag() before final()');
    }
    return Buffer.from(this.#computedTag);
  }

  setAuthTag(tag: Buffer | Uint8Array): this {
    this._authTag = toBytes(tag);
    return this;
  }

  setAutoPadding(_autoPadding?: boolean): this {
    return this;
  }

  // --- stream API ---
  override _transform(
    chunk: Buffer | Uint8Array,
    _enc: string,
    cb: (err?: Error | null) => void
  ): void {
    this._chunks.push(toBytes(chunk));
    cb();
  }

  override _flush(cb: (err?: Error | null) => void): void {
    try {
      this.push(this._process());
      cb();
    } catch (err) {
      cb(err instanceof Error ? err : new Error(String(err)));
    }
  }
}

class DecipherShim extends CipherShim {
  constructor(algorithm: string, key: Buffer | Uint8Array, iv: Buffer | Uint8Array) {
    super(algorithm, key, iv);
    this._encrypt = false;
  }
}

export function createCipheriv(algorithm: string, key: Buffer | Uint8Array, iv: Buffer | Uint8Array): CipherShim {
  return new CipherShim(algorithm, key, iv);
}

export function createDecipheriv(algorithm: string, key: Buffer | Uint8Array, iv: Buffer | Uint8Array): DecipherShim {
  return new DecipherShim(algorithm, key, iv);
}

// sign/verify — not available synchronously in browser; throw helpful errors
export function sign(_algorithm: string | null, _data: Buffer, _key: unknown): Buffer {
  throw new Error('crypto shim: sign() not available in browser; use SubtleCrypto API');
}

export function verify(_algorithm: string | null, _data: Buffer, _key: unknown, _signature: Buffer): boolean {
  throw new Error('crypto shim: verify() not available in browser; use SubtleCrypto API');
}

export function createSign(_algorithm: string): never {
  throw new Error('crypto shim: createSign() not available in browser');
}

export function createVerify(_algorithm: string): never {
  throw new Error('crypto shim: createVerify() not available in browser');
}

export function generateKeyPair(_type: string, _options: unknown, _callback: unknown): void {
  throw new Error('crypto shim: generateKeyPair() not available in browser; use SubtleCrypto API');
}

export function generateKeyPairSync(_type: string, _options: unknown): never {
  throw new Error('crypto shim: generateKeyPairSync() not available in browser');
}

export function scrypt(_password: unknown, _salt: unknown, _keylen: number, _options: unknown, _callback: unknown): void {
  throw new Error('crypto shim: scrypt() not available; use WebCrypto PBKDF2 or SubtleCrypto');
}

export function pbkdf2(_password: unknown, _salt: unknown, _iterations: number, _keylen: number, _digest: string, _callback: unknown): void {
  throw new Error('crypto shim: pbkdf2() not available synchronously in browser');
}

export const getHashes = (): Array<string> => ['sha256', 'sha512', 'sha1', 'md5'];

export const getCiphers = (): Array<string> => ['aes-256-gcm', 'aes-256-cbc', 'aes-256-ctr'];

export default {
  webcrypto,
  randomBytes,
  randomFillSync,
  randomUUID,
  randomInt,
  createHash,
  createHmac,
  timingSafeEqual,
  createCipheriv,
  createDecipheriv,
  sign,
  verify,
  createSign,
  createVerify,
  generateKeyPair,
  generateKeyPairSync,
  scrypt,
  pbkdf2,
  getHashes,
  getCiphers,
};
