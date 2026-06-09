// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * node-fetch-compatible Headers / Response.
 *
 * Signal's WebAPI and WebsocketResources rely on node-fetch extras the
 * browser globals don't have:
 *   - headers.raw() → Record<name, string[]>
 *   - response.buffer() → Buffer
 *   - response.body as a Node Readable (piped into createWriteStream)
 *
 * `new Response(body, init)` is also constructed directly from libsignal
 * chat responses (WebsocketResources), so the constructor must accept
 * node-fetch's (BodyInit, { status, statusText, headers }) shape.
 */

import { Buffer } from 'buffer';
import { Readable } from 'readable-stream';

type HeaderInit =
  | NodeHeaders
  | Array<[string, string]>
  | Record<string, string | Array<string>>
  | Headers
  | undefined;

export class NodeHeaders {
  // lower-cased name → list of values
  #map = new Map<string, Array<string>>();

  constructor(init?: HeaderInit) {
    if (init == null) {
      return;
    }
    if (init instanceof NodeHeaders) {
      for (const [name, values] of init.#map) {
        this.#map.set(name, [...values]);
      }
    } else if (Array.isArray(init)) {
      for (const [name, value] of init) {
        this.append(name, value);
      }
    } else if (typeof (init as Headers).forEach === 'function') {
      (init as Headers).forEach((value, name) => this.append(name, value));
    } else {
      for (const [name, value] of Object.entries(
        init as Record<string, string | Array<string>>
      )) {
        if (Array.isArray(value)) {
          for (const v of value) {
            this.append(name, v);
          }
        } else {
          this.append(name, value);
        }
      }
    }
  }

  append(name: string, value: string): void {
    const key = name.toLowerCase();
    const list = this.#map.get(key);
    if (list != null) {
      list.push(value);
    } else {
      this.#map.set(key, [value]);
    }
  }

  set(name: string, value: string): void {
    this.#map.set(name.toLowerCase(), [value]);
  }

  get(name: string): string | null {
    const list = this.#map.get(name.toLowerCase());
    return list != null ? list.join(', ') : null;
  }

  has(name: string): boolean {
    return this.#map.has(name.toLowerCase());
  }

  delete(name: string): void {
    this.#map.delete(name.toLowerCase());
  }

  /** node-fetch extension: every header name → array of raw values. */
  raw(): Record<string, Array<string>> {
    const out: Record<string, Array<string>> = {};
    for (const [name, values] of this.#map) {
      out[name] = [...values];
    }
    return out;
  }

  *entries(): IterableIterator<[string, string]> {
    for (const [name, values] of this.#map) {
      yield [name, values.join(', ')];
    }
  }

  [Symbol.iterator](): IterableIterator<[string, string]> {
    return this.entries();
  }

  keys(): IterableIterator<string> {
    return this.#map.keys();
  }

  forEach(callback: (value: string, name: string) => void): void {
    for (const [name, values] of this.#map) {
      callback(values.join(', '), name);
    }
  }
}

type ResponseInit = {
  status?: number;
  statusText?: string;
  headers?: HeaderInit;
  url?: string;
};

type NodeBodyInit =
  | Buffer
  | Uint8Array
  | string
  | Readable
  | ReadableStream
  | null
  | undefined;

/** Convert a browser ReadableStream into a Node Readable. */
function webToNodeReadable(webStream: ReadableStream): Readable {
  const reader = webStream.getReader();
  return new Readable({
    async read() {
      try {
        const { done, value } = await reader.read();
        if (done) {
          this.push(null);
        } else {
          this.push(Buffer.from(value as Uint8Array));
        }
      } catch (error) {
        this.destroy(error as Error);
      }
    },
  });
}

export class NodeResponse {
  readonly status: number;
  readonly statusText: string;
  readonly headers: NodeHeaders;
  readonly url: string;
  #bodyInit: NodeBodyInit;
  #browserResponse: Response | undefined;
  #bodyUsed = false;
  #cachedBody: Readable | null | undefined;

  constructor(body?: NodeBodyInit, init?: ResponseInit) {
    this.#bodyInit = body;
    this.status = init?.status ?? 200;
    this.statusText = init?.statusText ?? '';
    this.headers = new NodeHeaders(init?.headers);
    this.url = init?.url ?? '';
  }

  /** Wrap a real browser Response (for the fetch path). */
  static fromBrowser(response: Response): NodeResponse {
    const wrapped = new NodeResponse(undefined, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
      url: response.url,
    });
    wrapped.#browserResponse = response;
    return wrapped;
  }

  get ok(): boolean {
    return this.status >= 200 && this.status < 300;
  }

  get bodyUsed(): boolean {
    return this.#bodyUsed;
  }

  async arrayBuffer(): Promise<ArrayBuffer> {
    const buf = await this.buffer();
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  }

  async buffer(): Promise<Buffer> {
    this.#bodyUsed = true;
    if (this.#browserResponse != null) {
      return Buffer.from(await this.#browserResponse.arrayBuffer());
    }
    const body = this.#bodyInit;
    if (body == null) {
      return Buffer.alloc(0);
    }
    if (Buffer.isBuffer(body)) {
      return body;
    }
    if (body instanceof Uint8Array) {
      return Buffer.from(body);
    }
    if (typeof body === 'string') {
      return Buffer.from(body);
    }
    // Readable / web stream: collect to a buffer.
    const chunks: Array<Buffer> = [];
    const stream = this.body;
    if (stream == null) {
      return Buffer.alloc(0);
    }
    return new Promise((resolve, reject) => {
      stream.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
      stream.on('end', () => resolve(Buffer.concat(chunks)));
      stream.on('error', reject);
    });
  }

  async text(): Promise<string> {
    return (await this.buffer()).toString('utf8');
  }

  async json(): Promise<unknown> {
    return JSON.parse(await this.text());
  }

  /**
   * A Node Readable for the response body. Memoized: a web ReadableStream
   * can only be locked to one reader, and callers may touch `.body` more
   * than once (e.g. logging then piping).
   */
  get body(): Readable | null {
    if (this.#cachedBody !== undefined) {
      return this.#cachedBody;
    }
    this.#cachedBody = this.#computeBody();
    return this.#cachedBody;
  }

  #computeBody(): Readable | null {
    if (this.#browserResponse != null) {
      const webBody = this.#browserResponse.body;
      return webBody != null ? webToNodeReadable(webBody) : null;
    }
    const body = this.#bodyInit;
    if (body == null) {
      return null;
    }
    if (body instanceof Readable) {
      return body;
    }
    if (
      typeof (body as ReadableStream).getReader === 'function' &&
      !(body instanceof Uint8Array)
    ) {
      return webToNodeReadable(body as ReadableStream);
    }
    return Readable.from(
      Buffer.isBuffer(body) || body instanceof Uint8Array
        ? Buffer.from(body as Uint8Array)
        : Buffer.from(String(body))
    );
  }

  clone(): NodeResponse {
    const cloned = new NodeResponse(this.#bodyInit, {
      status: this.status,
      statusText: this.statusText,
      headers: this.headers,
      url: this.url,
    });
    cloned.#browserResponse = this.#browserResponse?.clone();
    return cloned;
  }
}
