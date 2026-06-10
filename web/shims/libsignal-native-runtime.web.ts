// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Runtime for the browser-side libsignal Native proxy. The generated module
 * web/generated/native-shim.web.ts re-exports one wrapper per flat Native
 * function, all funneling into nativeCall() here.
 *
 * - sync-classified calls block on the sync XHR bridge path;
 * - async-classified calls go over the WebSocket and may carry callback
 *   objects (protocol stores), which the server re-enters via cbreq frames;
 * - opaque native values travel as WireHandle tokens. libsignal's JS
 *   wrapper classes store whatever Native returns as `_nativeHandle`, so
 *   tokens flow back into later calls without the wrappers noticing.
 */

import { Buffer } from 'buffer';

import { bridge } from '../bridge/client.web.ts';
import type { WireHandle } from '../bridge/protocol.std.ts';
import { isWireHandle } from '../bridge/protocol.std.ts';
import { getBootPayload } from '../boot/payload.web.ts';

/**
 * Auto-release is DISABLED on purpose.
 *
 * A WireHandle is an opaque server-side native object. Many of them are
 * long-lived (chat/CDSI connections, stores) that the SERVER keeps alive on
 * our behalf, and the same server handle id can be wrapped by several
 * short-lived browser objects. Releasing a handle when one browser wrapper
 * is garbage-collected would free a server object still in use — which, for
 * a chat connection, closes the socket mid-registration. (That was the
 * cause of linking dying at "Syncing messages".)
 *
 * For a single-user self-hosted session, letting server handles accumulate
 * until the process restarts is the correct, safe trade-off. The explicit
 * release frame remains in the protocol for callers that genuinely own a
 * disposable handle, but the renderer never triggers it automatically.
 */
const finalizer = {
  register(_target: object, _handleId: number): void {
    // intentionally a no-op — see the comment above
  },
};

function getManifest(): Record<string, 'sync' | 'async'> {
  return getBootPayload()?.nativeManifest ?? {};
}

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function hasMethods(value: object): boolean {
  let proto: unknown = value;
  while (proto != null && proto !== Object.prototype) {
    for (const name of Object.getOwnPropertyNames(proto)) {
      if (name === 'constructor') {
        continue;
      }
      const descriptor = Object.getOwnPropertyDescriptor(proto, name);
      if (descriptor && typeof descriptor.value === 'function') {
        return true;
      }
    }
    proto = Object.getPrototypeOf(proto);
  }
  return false;
}

/**
 * Convert an outgoing argument (or callback return value) to its wire form.
 */
export function prepareOutgoing(
  value: unknown,
  options: { allowCallbacks: boolean; context: string }
): unknown {
  if (value == null || typeof value !== 'object') {
    if (typeof value === 'function') {
      throw new TypeError(
        `libsignal bridge: bare function argument in ${options.context}`
      );
    }
    return value;
  }
  if (ArrayBuffer.isView(value)) {
    return value;
  }
  if (isWireHandle(value)) {
    return value;
  }
  const withHandle = value as { _nativeHandle?: unknown };
  if (withHandle._nativeHandle != null) {
    return prepareOutgoing(withHandle._nativeHandle, options);
  }
  if (Array.isArray(value)) {
    return value.map(item => prepareOutgoing(item, options));
  }
  // A callback object (protocol store) — including a PLAIN object literal
  // with method properties, which is exactly how libsignal's
  // bridgeSessionStore/bridgeIdentityKeyStore wrappers are shaped. This
  // must be checked before the plain-object recursion, or we'd descend
  // into the methods and reject them as "bare function" arguments.
  if (hasMethods(value)) {
    if (!options.allowCallbacks) {
      throw new TypeError(
        `libsignal bridge: callback object passed to sync call ${options.context}`
      );
    }
    return bridge.registerCallback(value as Record<string, unknown>);
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = prepareOutgoing(item, options);
    }
    return out;
  }
  throw new TypeError(
    `libsignal bridge: cannot send ${value.constructor?.name ?? 'object'} in ${
      options.context
    }`
  );
}

/** Convert an incoming wire value into what libsignal JS wrappers expect. */
export function reviveIncoming(value: unknown): unknown {
  if (value == null || typeof value !== 'object') {
    return value;
  }
  if (value instanceof Uint8Array) {
    // libsignal callers expect Buffer methods on returned byte arrays.
    return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  }
  if (isWireHandle(value)) {
    finalizer.register(value, (value as WireHandle).__native_handle);
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(reviveIncoming);
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = reviveIncoming(item);
    }
    return out;
  }
  return value;
}

// Reconstruct libsignal error classes so `instanceof LibSignalErrorBase`
// and `.code` checks in app code keep working across the bridge. The
// Errors module is pure JS and ships in the browser bundle.
let errorClasses: Record<string, unknown> | undefined;

export function registerErrorClasses(classes: Record<string, unknown>): void {
  errorClasses = classes;
}

function reviveError(error: unknown, method: string): unknown {
  if (!(error instanceof Error) || errorClasses == null) {
    return error;
  }
  const ErrorClass = errorClasses[error.name];
  if (typeof ErrorClass !== 'function') {
    return error;
  }
  const revived = Object.create(
    (ErrorClass as { prototype: object }).prototype
  ) as Error & Record<string, unknown>;
  for (const key of Object.keys(error)) {
    revived[key] = (error as unknown as Record<string, unknown>)[key];
  }
  revived.message = error.message;
  revived.stack = error.stack;
  Object.defineProperty(revived, 'name', {
    value: error.name,
    configurable: true,
  });
  if (revived.operation == null) {
    revived.operation = method;
  }
  return revived;
}

function hasCallbackObject(args: ReadonlyArray<unknown>): boolean {
  return args.some(arg => {
    if (arg == null || typeof arg !== 'object') {
      return false;
    }
    if (ArrayBuffer.isView(arg) || Array.isArray(arg) || isWireHandle(arg)) {
      return false;
    }
    if ((arg as { _nativeHandle?: unknown })._nativeHandle != null) {
      return false;
    }
    return !isPlainObject(arg) && hasMethods(arg);
  });
}

/**
 * The native handle registry lives in the bridge server's memory. If the
 * server restarts, every handle the browser still holds becomes invalid —
 * surfacing as "failed to downcast" / "Unknown native handle". The session
 * can't recover in place (the Net/asyncRuntime objects are gone), so reload
 * once to rebuild everything against the fresh server. Guarded so a genuine
 * persistent failure can't loop.
 */
const RELOAD_FLAG = '__signal_web_stale_handle_reload__';
let clearedReloadFlag = false;
function noteNativeSuccess(): void {
  // Once the fresh session makes a successful native call, drop the guard so
  // a later server restart can self-heal again.
  if (!clearedReloadFlag && typeof window !== 'undefined') {
    clearedReloadFlag = true;
    try {
      sessionStorage.removeItem(RELOAD_FLAG);
    } catch {
      // ignore
    }
  }
}
function maybeReloadOnStaleHandle(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  if (
    !/failed to downcast|Unknown native handle|JsBox</i.test(message) ||
    typeof window === 'undefined'
  ) {
    return;
  }
  try {
    if (sessionStorage.getItem(RELOAD_FLAG)) {
      return; // already reloaded once this session; don't loop
    }
    sessionStorage.setItem(RELOAD_FLAG, '1');
    // eslint-disable-next-line no-console
    console.warn(
      'libsignal bridge: stale native handle (server restarted?) — reloading'
    );
    window.location.reload();
  } catch {
    // sessionStorage unavailable; skip
  }
}

export function nativeCall(method: string, args: ReadonlyArray<unknown>): unknown {
  let kind = getManifest()[method] ?? 'sync';

  // Callback-carrying calls must use the WebSocket path regardless of
  // classification: the server re-enters the browser mid-call, which the
  // blocking sync-XHR transport cannot service.
  if (kind === 'sync' && hasCallbackObject(args)) {
    // eslint-disable-next-line no-console
    console.warn(
      `libsignal bridge: upgrading sync call ${method} to async (callback arg)`
    );
    kind = 'async';
  }

  if (kind === 'async') {
    const prepared = args.map(arg =>
      prepareOutgoing(arg, { allowCallbacks: true, context: method })
    );
    return bridge
      .invoke('native', method, prepared)
      .then(value => {
        noteNativeSuccess();
        return reviveIncoming(value);
      })
      .catch(error => {
        maybeReloadOnStaleHandle(error);
        throw reviveError(error, method);
      });
  }

  const prepared = args.map(arg =>
    prepareOutgoing(arg, { allowCallbacks: false, context: method })
  );
  try {
    const result = reviveIncoming(bridge.syncCall(method, prepared));
    noteNativeSuccess();
    return result;
  } catch (error) {
    maybeReloadOnStaleHandle(error);
    throw reviveError(error, method);
  }
}

// Debug access from the devtools console (self-hosted tool; harmless).
(globalThis as unknown as Record<string, unknown>).__SIGNAL_WEB_DEBUG__ = {
  bridge,
  nativeCall,
};

// Install the callback-path transforms on the transport.
bridge.reviveCallbackArg = reviveIncoming;
bridge.prepareCallbackResult = value =>
  prepareOutgoing(value, {
    allowCallbacks: false,
    context: 'callback result',
  });

/** Local stand-ins for the two non-RPC Native entry points. */
export function registerErrorsLocal(errorsModule: Record<string, unknown>): void {
  registerErrorClasses(errorsModule);
}

export function initLoggerLocal(
  _maxLevel: unknown,
  _callback: unknown
): void {
  // Server-side libsignal logging is configured by the bridge server.
}
