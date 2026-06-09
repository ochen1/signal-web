// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser shim for node:timers and node:timers/promises.
 * Timers pass through to globalThis. timers/promises provides Promise wrappers.
 */

export const setTimeout = globalThis.setTimeout.bind(globalThis);
export const clearTimeout = globalThis.clearTimeout.bind(globalThis);
export const setInterval = globalThis.setInterval.bind(globalThis);
export const clearInterval = globalThis.clearInterval.bind(globalThis);
export const setImmediate = (fn: (...args: Array<unknown>) => void, ...args: Array<unknown>): ReturnType<typeof globalThis.setTimeout> => {
  return globalThis.setTimeout(() => fn(...args), 0);
};
export const clearImmediate = (id: ReturnType<typeof globalThis.setTimeout>): void => {
  globalThis.clearTimeout(id);
};

export const promises = {
  setTimeout: (ms: number, value?: unknown): Promise<unknown> =>
    new Promise(resolve => globalThis.setTimeout(() => resolve(value), ms)),
  setInterval: async function* (ms: number, value?: unknown): AsyncGenerator<unknown> {
    while (true) {
      await new Promise(resolve => globalThis.setTimeout(resolve, ms));
      yield value;
    }
  },
  setImmediate: (value?: unknown): Promise<unknown> =>
    new Promise(resolve => globalThis.setTimeout(() => resolve(value), 0)),
};

export default {
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  setImmediate,
  clearImmediate,
  promises,
};
