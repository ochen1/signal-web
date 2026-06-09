// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser process shim. Installed as globalThis.process by globals-prelude.
 */

function detectPlatform(): string {
  if (typeof navigator === 'undefined') return 'linux';
  const ua = navigator.userAgent || '';
  if (/Mac/i.test(ua)) return 'darwin';
  if (/Win/i.test(ua)) return 'win32';
  if (/Linux/i.test(ua)) return 'linux';
  return 'linux';
}

function detectChromeVersion(): string {
  if (typeof navigator === 'undefined') return '120.0.0.0';
  const m = /Chrome\/(\S+)/.exec(navigator.userAgent);
  return m ? m[1] : '120.0.0.0';
}

const _startTime = Date.now();

const processShim = {
  env: {
    NODE_ENV: 'development',
    IS_BUNDLED: 'true',
  } as Record<string, string | undefined>,

  platform: detectPlatform(),

  arch: 'arm64',

  type: 'renderer',

  versions: {
    node: '24.15.0',
    get chrome() { return detectChromeVersion(); },
    electron: '0.0.0-web',
    v8: '12.0.0',
    uv: '0',
    zlib: '0',
    ares: '0',
    modules: '0',
    http_parser: '0',
    openssl: '0',
    icu: '0',
    unicode: '0',
    cldr: '0',
    tz: '0',
  },

  nextTick(fn: (...args: Array<unknown>) => void, ...args: Array<unknown>): void {
    queueMicrotask(() => fn(...args));
  },

  cwd(): string {
    return '/';
  },

  argv: ['signal-web'],

  argv0: 'signal-web',

  pid: 1,

  ppid: 0,

  title: 'signal-web',

  hrtime(time?: [number, number]): [number, number] {
    const now = performance.now() * 1e6;
    const sec = Math.floor(now / 1e9);
    const ns = Math.floor(now % 1e9);
    if (time) {
      const diff = (sec - time[0]) * 1e9 + (ns - time[1]);
      return [Math.floor(diff / 1e9), diff % 1e9];
    }
    return [sec, ns];
  },

  on(_event: string, _listener: (...args: Array<unknown>) => void): typeof processShim {
    return processShim;
  },

  off(_event: string, _listener: (...args: Array<unknown>) => void): typeof processShim {
    return processShim;
  },

  once(_event: string, _listener: (...args: Array<unknown>) => void): typeof processShim {
    return processShim;
  },

  emit(_event: string, ..._args: Array<unknown>): boolean {
    return false;
  },

  removeListener(_event: string, _listener: (...args: Array<unknown>) => void): typeof processShim {
    return processShim;
  },

  addListener(_event: string, _listener: (...args: Array<unknown>) => void): typeof processShim {
    return processShim;
  },

  exit(code?: number): never {
    throw new Error(`process.exit(${code ?? 0}) called in browser context`);
  },

  abort(): never {
    throw new Error('process.abort() called in browser context');
  },

  memoryUsage(): Record<string, number> {
    return {
      rss: 0,
      heapTotal: 0,
      heapUsed: 0,
      external: 0,
      arrayBuffers: 0,
    };
  },

  uptime(): number {
    return (Date.now() - _startTime) / 1000;
  },

  emitWarning(warning: unknown, ..._args: Array<unknown>): void {
    // eslint-disable-next-line no-console
    console.warn('[process.emitWarning]', warning);
  },

  binding(_name: string): never {
    throw new Error(`process.binding('${_name}') not available in browser`);
  },

  // Minimal EventEmitter compatibility
  setMaxListeners(_n: number): void {},

  stdout: {
    write(data: string): void {
      // eslint-disable-next-line no-console
      console.log(data);
    },
    isTTY: false,
  },

  stderr: {
    write(data: string): void {
      // eslint-disable-next-line no-console
      console.error(data);
    },
    isTTY: false,
  },

  stdin: {
    read: () => null,
    isTTY: false,
    on: () => processShim.stdin,
    once: () => processShim.stdin,
    removeListener: () => processShim.stdin,
  },
};

// hrtime.bigint extension
(processShim.hrtime as unknown as { bigint: () => bigint }).bigint = (): bigint => {
  return BigInt(Math.floor(performance.now() * 1e6));
};

export default processShim;

// Named exports so `import { memoryUsage, nextTick, ... } from 'node:process'` works
export const { env, platform, arch, type, versions, nextTick, cwd, argv, argv0, pid, ppid, title, hrtime, on, off, once, emit, removeListener, addListener, exit, abort, memoryUsage, uptime, emitWarning, binding, setMaxListeners, stdout, stderr, stdin } = processShim;
