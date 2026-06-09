// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser shim for node:util.
 */

export function promisify(fn: Function): (...args: Array<unknown>) => Promise<unknown> {
  return (...args: Array<unknown>) =>
    new Promise((resolve, reject) => {
      fn(...args, (err: Error | null, value: unknown) => {
        if (err) reject(err);
        else resolve(value);
      });
    });
}

export function callbackify(fn: (...args: Array<unknown>) => Promise<unknown>): (...args: Array<unknown>) => void {
  return (...args: Array<unknown>) => {
    const callback = args.pop() as (err: Error | null, result?: unknown) => void;
    fn(...args).then(
      result => callback(null, result),
      err => callback(err instanceof Error ? err : new Error(String(err)))
    );
  };
}

export function inherits(ctor: Function, superCtor: Function): void {
  ctor.super_ = superCtor;
  Object.setPrototypeOf(ctor.prototype, superCtor.prototype);
}

export const TextEncoder = globalThis.TextEncoder;
export const TextDecoder = globalThis.TextDecoder;

export function format(fmt: unknown, ...args: Array<unknown>): string {
  if (typeof fmt !== 'string') return String(fmt);
  let i = 0;
  return fmt.replace(/%[sdjifoO%]/g, match => {
    if (match === '%%') return '%';
    const arg = args[i++];
    switch (match) {
      case '%s': return String(arg);
      case '%d': return Number(arg).toString();
      case '%i': return parseInt(String(arg), 10).toString();
      case '%f': return parseFloat(String(arg)).toString();
      case '%j': try { return JSON.stringify(arg); } catch { return '[Circular]'; }
      case '%o': case '%O': return JSON.stringify(arg, null, 2);
      default: return match;
    }
  });
}

export const inspect = (value: unknown, _options?: unknown): string => {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
};

export function deprecate<T extends Function>(fn: T, _msg?: string): T {
  return fn;
}

export function parseArgs(config?: {
  args?: Array<string>;
  options?: Record<string, { type: string; short?: string; default?: unknown }>;
  strict?: boolean;
  allowPositionals?: boolean;
}): { values: Record<string, unknown>; positionals: Array<string> } {
  const args = config?.args ?? [];
  const options = config?.options ?? {};
  const values: Record<string, unknown> = {};
  const positionals: Array<string> = [];
  for (const [name, opt] of Object.entries(options)) {
    if (opt.default !== undefined) {
      values[name] = opt.default;
    }
  }
  let i = 0;
  while (i < args.length) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const optDef = options[key];
      if (optDef?.type === 'boolean') {
        values[key] = true;
      } else if (optDef?.type === 'string' && i + 1 < args.length) {
        values[key] = args[++i];
      }
    } else if (arg.startsWith('-') && arg.length === 2) {
      // short option
      for (const [name, opt] of Object.entries(options)) {
        if (opt.short === arg.slice(1)) {
          if (opt.type === 'boolean') values[name] = true;
          else if (opt.type === 'string' && i + 1 < args.length) values[name] = args[++i];
        }
      }
    } else {
      positionals.push(arg);
    }
    i++;
  }
  return { values, positionals };
}

export function isBuffer(value: unknown): boolean {
  return value instanceof Uint8Array;
}

export const types = {
  isUint8Array(value: unknown): value is Uint8Array {
    return value instanceof Uint8Array;
  },
  isArrayBuffer(value: unknown): value is ArrayBuffer {
    return value instanceof ArrayBuffer;
  },
  isSharedArrayBuffer(value: unknown): value is SharedArrayBuffer {
    return typeof SharedArrayBuffer !== 'undefined' && value instanceof SharedArrayBuffer;
  },
  isDate(value: unknown): value is Date {
    return value instanceof Date;
  },
  isRegExp(value: unknown): value is RegExp {
    return value instanceof RegExp;
  },
  isNativeError(value: unknown): value is Error {
    return value instanceof Error;
  },
  isGeneratorFunction(value: unknown): boolean {
    if (typeof value !== 'function') return false;
    const name = (value as { constructor?: { name?: string } }).constructor?.name;
    return name === 'GeneratorFunction';
  },
  isAsyncFunction(value: unknown): boolean {
    if (typeof value !== 'function') return false;
    const name = (value as { constructor?: { name?: string } }).constructor?.name;
    return name === 'AsyncFunction';
  },
  isMap(value: unknown): value is Map<unknown, unknown> {
    return value instanceof Map;
  },
  isSet(value: unknown): value is Set<unknown> {
    return value instanceof Set;
  },
  isWeakMap(value: unknown): value is WeakMap<object, unknown> {
    return value instanceof WeakMap;
  },
  isWeakSet(value: unknown): value is WeakSet<object> {
    return value instanceof WeakSet;
  },
  isSymbol(value: unknown): value is symbol {
    return typeof value === 'symbol';
  },
  isNumberObject(value: unknown): boolean {
    return typeof value === 'object' && value !== null && Object.prototype.toString.call(value) === '[object Number]';
  },
  isStringObject(value: unknown): boolean {
    return typeof value === 'object' && value !== null && Object.prototype.toString.call(value) === '[object String]';
  },
  isBooleanObject(value: unknown): boolean {
    return typeof value === 'object' && value !== null && Object.prototype.toString.call(value) === '[object Boolean]';
  },
  isPromise(value: unknown): value is Promise<unknown> {
    return value instanceof Promise;
  },
  isProxy(_value: unknown): boolean {
    return false; // can't detect Proxy in the browser
  },
};

export default {
  promisify,
  callbackify,
  inherits,
  TextEncoder,
  TextDecoder,
  format,
  inspect,
  deprecate,
  isBuffer,
  types,
};
