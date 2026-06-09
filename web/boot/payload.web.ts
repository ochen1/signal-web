// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Access to the /api/boot payload. The boot loader (boot.web.ts) runs in a
 * separate, earlier bundle than the app, so the payload is shared through a
 * global rather than module state.
 */

import type { BootPayload } from '../bridge/protocol.std.ts';

const KEY = '__SIGNAL_WEB_BOOT__';

export function setBootPayload(payload: BootPayload): void {
  (globalThis as Record<string, unknown>)[KEY] = payload;
}

export function getBootPayload(): BootPayload | undefined {
  return (globalThis as Record<string, unknown>)[KEY] as
    | BootPayload
    | undefined;
}

export function requireBootPayload(): BootPayload {
  const payload = getBootPayload();
  if (payload == null) {
    throw new Error(
      'signal-web: boot payload missing — boot.web.ts must run before the app'
    );
  }
  return payload;
}
