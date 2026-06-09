// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Minimal browser shim for node:assert.
 */

export class AssertionError extends Error {
  actual: unknown;
  expected: unknown;
  operator: string;
  constructor(options?: { message?: string; actual?: unknown; expected?: unknown; operator?: string }) {
    super(options?.message ?? 'AssertionError');
    this.name = 'AssertionError';
    this.actual = options?.actual;
    this.expected = options?.expected;
    this.operator = options?.operator ?? '';
  }
}

function assert(condition: unknown, message?: string | Error): asserts condition {
  if (!condition) {
    throw message instanceof Error
      ? message
      : new AssertionError({ message: message ?? 'Assertion failed', actual: condition, expected: true, operator: '==' });
  }
}

assert.ok = assert;

assert.strictEqual = function strictEqual(actual: unknown, expected: unknown, message?: string) {
  if (actual !== expected) {
    throw new AssertionError({ message: message ?? `${actual} !== ${expected}`, actual, expected, operator: '===' });
  }
};

assert.notStrictEqual = function notStrictEqual(actual: unknown, expected: unknown, message?: string) {
  if (actual === expected) {
    throw new AssertionError({ message: message ?? `${actual} === ${expected}`, actual, expected, operator: '!==' });
  }
};

assert.deepStrictEqual = function deepStrictEqual(actual: unknown, expected: unknown, message?: string) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) {
    throw new AssertionError({ message: message ?? `${a} deep !== ${b}`, actual, expected, operator: 'deepStrictEqual' });
  }
};

assert.notDeepStrictEqual = function notDeepStrictEqual(actual: unknown, expected: unknown, message?: string) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a === b) {
    throw new AssertionError({ message: message ?? `deep equal`, actual, expected, operator: 'notDeepStrictEqual' });
  }
};

assert.equal = function equal(actual: unknown, expected: unknown, message?: string) {
  // eslint-disable-next-line eqeqeq
  if (actual != expected) {
    throw new AssertionError({ message: message ?? `${actual} != ${expected}`, actual, expected, operator: '==' });
  }
};

assert.notEqual = function notEqual(actual: unknown, expected: unknown, message?: string) {
  // eslint-disable-next-line eqeqeq
  if (actual == expected) {
    throw new AssertionError({ message: message ?? `${actual} == ${expected}`, actual, expected, operator: '!=' });
  }
};

assert.throws = function throws(fn: () => unknown, _expected?: unknown, message?: string): void {
  try {
    fn();
  } catch {
    return;
  }
  throw new AssertionError({ message: message ?? 'Expected function to throw' });
};

assert.doesNotThrow = function doesNotThrow(fn: () => unknown, _expected?: unknown, message?: string): void {
  try {
    fn();
  } catch (err) {
    throw new AssertionError({ message: message ?? `Got unwanted exception: ${err}` });
  }
};

assert.rejects = async function rejects(fn: () => Promise<unknown>): Promise<void> {
  try {
    await fn();
  } catch {
    return;
  }
  throw new AssertionError({ message: 'Expected promise to reject' });
};

assert.ifError = function ifError(value: unknown): void {
  if (value != null && value !== false) {
    throw value instanceof Error ? value : new Error(String(value));
  }
};

assert.fail = function fail(message?: string | Error): never {
  throw message instanceof Error ? message : new AssertionError({ message: message ?? 'Assertion failed' });
};

assert.AssertionError = AssertionError;

export default assert;
export { assert };
