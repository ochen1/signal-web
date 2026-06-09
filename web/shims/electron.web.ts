// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser replacement for the `electron` renderer module. IPC maps onto the
 * bridge: invoke/send over the WebSocket, sendSync from the pre-fetched
 * /api/boot payload, `on` from server push frames. SQL channels are routed
 * to their dedicated namespaces so the server can keep them on the worker
 * pool fast path.
 */

import { bridge } from '../bridge/client.web.ts';
import { getBootPayload } from '../boot/payload.web.ts';

// Keep in sync with ts/sql/channels.preload.ts
const SQL_READ_KEY = 'sql-channel:read';
const SQL_WRITE_KEY = 'sql-channel:write';

type IpcListener = (event: IpcRendererEventShim, ...args: Array<unknown>) => void;

export type IpcRendererEventShim = {
  sender: unknown;
  senderId: number;
  ports: Array<unknown>;
  preventDefault: () => void;
  reply: (...args: Array<unknown>) => void;
};

function makeEvent(): IpcRendererEventShim {
  return {
    sender: undefined,
    senderId: 0,
    ports: [],
    preventDefault: () => undefined,
    reply: () => undefined,
  };
}

class IpcRendererShim {
  #subscriptions = new Map<string, Map<IpcListener, () => void>>();

  async invoke(channel: string, ...args: Array<unknown>): Promise<unknown> {
    if (channel === SQL_READ_KEY) {
      const [name, sqlArgs] = args;
      return bridge.invoke('sql-read', String(name), sqlArgs as Array<unknown>);
    }
    if (channel === SQL_WRITE_KEY) {
      const [name, sqlArgs] = args;
      return bridge.invoke(
        'sql-write',
        String(name),
        sqlArgs as Array<unknown>
      );
    }
    return bridge.invoke('ipc', channel, args);
  }

  send(channel: string, ...args: Array<unknown>): void {
    bridge.send('ipc-send', channel, args);
  }

  sendSync(channel: string, ...args: Array<unknown>): unknown {
    const boot = getBootPayload();
    if (boot != null && channel in boot.sync) {
      return boot.sync[channel];
    }
    throw new Error(
      `electron shim: sendSync('${channel}') is not in the boot payload`
    );
  }

  on(channel: string, listener: IpcListener): this {
    const wrapped = (...args: ReadonlyArray<unknown>) => {
      listener(makeEvent(), ...args);
    };
    const unsubscribe = bridge.onPush(channel, wrapped);
    let listeners = this.#subscriptions.get(channel);
    if (listeners == null) {
      listeners = new Map();
      this.#subscriptions.set(channel, listeners);
    }
    listeners.set(listener, unsubscribe);
    return this;
  }

  once(channel: string, listener: IpcListener): this {
    const onceListener: IpcListener = (event, ...args) => {
      this.removeListener(channel, onceListener);
      listener(event, ...args);
    };
    return this.on(channel, onceListener);
  }

  removeListener(channel: string, listener: IpcListener): this {
    const listeners = this.#subscriptions.get(channel);
    const unsubscribe = listeners?.get(listener);
    if (unsubscribe != null) {
      unsubscribe();
      listeners?.delete(listener);
    }
    return this;
  }

  off(channel: string, listener: IpcListener): this {
    return this.removeListener(channel, listener);
  }

  removeAllListeners(channel?: string): this {
    if (channel == null) {
      for (const name of Array.from(this.#subscriptions.keys())) {
        this.removeAllListeners(name);
      }
      return this;
    }
    const listeners = this.#subscriptions.get(channel);
    if (listeners != null) {
      for (const unsubscribe of listeners.values()) {
        unsubscribe();
      }
      this.#subscriptions.delete(channel);
    }
    return this;
  }

  setMaxListeners(_count: number): this {
    return this;
  }

  // Used by some Electron-flavored code paths; no-op in the browser.
  postMessage(_channel: string, _message: unknown): void {
    // not supported
  }
}

export const ipcRenderer = new IpcRendererShim();

export const contextBridge = {
  exposeInMainWorld(key: string, value: unknown): void {
    (window as unknown as Record<string, unknown>)[key] = value;
  },
};

export const clipboard = {
  writeText(text: string): void {
    void navigator.clipboard?.writeText(text);
  },
  async readText(): Promise<string> {
    return navigator.clipboard?.readText() ?? '';
  },
  writeImage(_image: unknown): void {
    // not supported in the browser shim
  },
};

export const shell = {
  openExternal(url: string): Promise<void> {
    window.open(url, '_blank', 'noopener,noreferrer');
    return Promise.resolve();
  },
  showItemInFolder(_path: string): void {
    // not supported in the browser shim
  },
};

export const webFrame = {
  setZoomFactor(_factor: number): void {
    // browser zoom is user-controlled
  },
  getZoomFactor(): number {
    return 1;
  },
  setSpellCheckProvider(): void {
    // not supported
  },
};

export const webUtils = {
  getPathForFile(_file: File): string {
    // Browser files have no filesystem path; attachment paths flow through
    // the fs bridge namespace instead.
    return '';
  },
};

export const crashReporter = {
  addExtraParameter(): void {},
  removeExtraParameter(): void {},
};

export const nativeImage = {
  createFromDataURL(dataUrl: string): { toDataURL: () => string } {
    return { toDataURL: () => dataUrl };
  },
  createEmpty(): { toDataURL: () => string } {
    return { toDataURL: () => 'data:,' };
  },
};

// Renderer code only type-imports these in upstream; provide inert values
// in case anything touches them at runtime.
export const ipcMain = undefined;
export const app = undefined;

export default {
  ipcRenderer,
  contextBridge,
  clipboard,
  shell,
  webFrame,
  webUtils,
  crashReporter,
  nativeImage,
};
