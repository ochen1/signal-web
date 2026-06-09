// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser shim for node:v8.
 *
 * IMPORTANT: serialize/deserialize are IDENTITY functions here.
 * The sql bridge contract depends on this: ipcRenderer.invoke('sql-channel:read'|'write',
 * name, v8.serialize(args)) — the browser sends args as-is over MessagePack
 * which is already binary-safe. The bridge server uses real v8 serialize/deserialize
 * after receiving the frame. So the identity shim is correct for the browser side.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serialize(x: any): any {
  // IDENTITY: see comment above — the bridge serializes via MessagePack
  return x;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function deserialize(x: any): any {
  // IDENTITY: see comment above
  return x;
}

export function getHeapStatistics(): Record<string, number> {
  return {
    total_heap_size: 0,
    total_heap_size_executable: 0,
    total_physical_size: 0,
    total_available_size: 0,
    used_heap_size: 0,
    heap_size_limit: 0,
    malloced_memory: 0,
    peak_malloced_memory: 0,
    does_zap_garbage: 0,
    number_of_native_contexts: 0,
    number_of_detached_contexts: 0,
  };
}

export function getHeapSpaceStatistics(): Array<Record<string, unknown>> {
  return [];
}

export function writeHeapSnapshot(_filename?: string): string {
  return '';
}

export function getHeapSnapshot(): NodeJS.ReadableStream {
  throw new Error('v8 shim: getHeapSnapshot() not available in browser');
}

export function setFlagsFromString(_flags: string): void {
  // no-op
}

export default {
  serialize,
  deserialize,
  getHeapStatistics,
  getHeapSpaceStatistics,
  writeHeapSnapshot,
  setFlagsFromString,
};
