// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * First script on the page. Fetches the boot payload (which answers every
 * ipcRenderer.sendSync the app will make), installs minimal Node-ish
 * globals, then loads the app bundle and starts it — mirroring how
 * background.html's inline script calls window.startApp() after the
 * Electron preload has run.
 */

import { decode } from '@msgpack/msgpack';

import type { BootPayload } from '../bridge/protocol.std.ts';
import { BOOT_PATH } from '../bridge/protocol.std.ts';
import { setBootPayload } from './payload.web.ts';

const APP_BUNDLE_URL = '/bundles-web/app.js';

async function fetchBootPayload(): Promise<BootPayload> {
  const response = await fetch(BOOT_PATH, {
    headers: { accept: 'application/x-msgpack' },
  });
  if (!response.ok) {
    throw new Error(`boot: /api/boot failed with HTTP ${response.status}`);
  }
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('msgpack')) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    return decode(bytes, { useBigInt64: true }) as BootPayload;
  }
  return (await response.json()) as BootPayload;
}

function showFatalError(error: unknown): void {
  // eslint-disable-next-line no-console
  console.error('signal-web boot failed', error);
  const container = document.getElementById('app-container');
  if (container != null) {
    const message = document.createElement('pre');
    message.style.cssText =
      'padding: 24px; white-space: pre-wrap; font-family: monospace;';
    message.textContent = `Signal Web failed to start:\n\n${
      error instanceof Error ? (error.stack ?? error.message) : String(error)
    }`;
    container.replaceChildren(message);
  }
}

function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) {
    return;
  }
  // PWA shell caching; never blocks boot.
  navigator.serviceWorker.register('/sw.js').catch(error => {
    // eslint-disable-next-line no-console
    console.warn('boot: service worker registration failed', error);
  });
}

async function main(): Promise<void> {
  const payload = await fetchBootPayload();
  setBootPayload(payload);

  // The app bundle is built separately; its own prelude installs Buffer,
  // process and friends before any upstream module runs.
  await import(/* @vite-ignore */ APP_BUNDLE_URL);

  const { startApp } = window as unknown as {
    startApp?: () => void;
  };
  if (typeof startApp !== 'function') {
    throw new Error('boot: app bundle did not define window.startApp');
  }
  startApp();
  registerServiceWorker();
}

main().catch(showFatalError);
