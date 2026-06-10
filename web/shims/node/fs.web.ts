// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser shim for node:fs.
 *
 * The operations Signal actually uses against the user-data dir in the
 * renderer — streaming a link-and-sync backup to/from disk, plus the
 * surrounding stat/ensure/unlink — are bridged to the server's real
 * filesystem via the `fs` namespace (see web/server/fs.node.ts). Bytes
 * stream chunk-by-chunk so multi-hundred-MB archives never sit in memory.
 *
 * Synchronous fs APIs cannot be bridged (the bridge is async); they remain
 * stubs. existsSync returns false so callers take their "missing" path.
 */

import { Readable, Writable } from 'readable-stream';

import { bridge } from '../../bridge/client.web.ts';

function unsupported(fn: string): never {
  throw Object.assign(new Error(`SignalWebFsUnsupported: ${fn}`), {
    name: 'SignalWebFsUnsupported',
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const stub = (name: string) => (..._args: Array<any>): never => unsupported(name);

function fs(method: string, args: ReadonlyArray<unknown>): Promise<unknown> {
  return bridge.invoke('fs', method, args);
}

// ---- sync APIs: cannot be bridged ----

export function existsSync(_path: string): boolean {
  return false;
}

export const readFileSync = stub('readFileSync');
export const writeFileSync = stub('writeFileSync');
export const unlinkSync = stub('unlinkSync');
export const mkdirSync = stub('mkdirSync');
export const readdirSync = stub('readdirSync');
export const statSync = stub('statSync');
export const lstatSync = stub('lstatSync');
export const renameSync = stub('renameSync');
export const copyFileSync = stub('copyFileSync');
export const appendFileSync = stub('appendFileSync');
export const chmodSync = stub('chmodSync');
export const rmdirSync = stub('rmdirSync');
export const rmSync = stub('rmSync');
export const openSync = stub('openSync');
export const closeSync = stub('closeSync');
export const readSync = stub('readSync');
export const writeSync = stub('writeSync');
export const fstatSync = stub('fstatSync');
export const fsyncSync = stub('fsyncSync');
export const truncateSync = stub('truncateSync');
export const ftruncateSync = stub('ftruncateSync');
export const accessSync = stub('accessSync');
export const symlinkSync = stub('symlinkSync');
export const readlinkSync = stub('readlinkSync');
export const realpathSync = stub('realpathSync');
export const mkdtempSync = stub('mkdtempSync');

// ---- async APIs ----
// These ARE the `node:fs/promises` named exports (the rolldown alias points
// both 'fs' and 'fs/promises' here), so they must be bridged, not stubbed.

type StatResultEarly = { size: number; isFile: boolean; mtimeMs: number } | null;

export async function readFile(path: string): Promise<Uint8Array> {
  return fs('readFile', [path]) as Promise<Uint8Array>;
}
export async function writeFile(
  path: string,
  data: Uint8Array | string
): Promise<void> {
  await fs('writeFile', [path, data]);
}
export async function unlink(path: string): Promise<void> {
  await fs('unlink', [path]);
}
export async function mkdir(path: string): Promise<void> {
  await fs('mkdir', [path]);
}
export async function rename(from: string, to: string): Promise<void> {
  await fs('rename', [from, to]);
}
export async function rm(path: string): Promise<void> {
  await fs('rm', [path]);
}
export async function stat(
  path: string
): Promise<{ size: number; isFile: () => boolean; isDirectory: () => boolean; mtimeMs: number }> {
  return makeStat((await fs('stat', [path])) as StatResultEarly);
}
export async function access(path: string): Promise<void> {
  const result = (await fs('stat', [path])) as StatResultEarly;
  if (result == null) {
    const err = new Error('ENOENT') as NodeJS.ErrnoException;
    err.code = 'ENOENT';
    throw err;
  }
}

export const readdir = stub('readdir');
export const lstat = stub('lstat');
export const copyFile = stub('copyFile');
export const appendFile = stub('appendFile');
export const chmod = stub('chmod');
export const rmdir = stub('rmdir');
export const close = stub('close');
export const read = stub('read');
export const write = stub('write');
export const fstat = stub('fstat');
export const fsync = stub('fsync');
export const truncate = stub('truncate');
export const ftruncate = stub('ftruncate');
export const symlink = stub('symlink');
export const readlink = stub('readlink');
export const realpath = stub('realpath');
export const mkdtemp = stub('mkdtemp');
export const watch = stub('watch');
export const watchFile = stub('watchFile');
export const unwatchFile = stub('unwatchFile');
export const statfs = stub('statfs');

// ---- bridged streaming I/O ----

type StatResult = { size: number; isFile: boolean; mtimeMs: number } | null;

class BridgeWriteStream extends Writable {
  #handle: number | undefined;
  #open: Promise<number>;

  constructor(path: string, options?: { flags?: string; start?: number }) {
    super();
    this.#open = fs('openWrite', [
      path,
      { flags: options?.flags ?? 'w', start: options?.start },
    ]).then(id => {
      this.#handle = id as number;
      return this.#handle;
    });
    this.#open.catch(error => this.destroy(error as Error));
  }

  // readable-stream typings are loose here; match node's _write shape.
  override _write(
    chunk: Uint8Array | string,
    _encoding: string,
    callback: (error?: Error | null) => void
  ): void {
    this.#open
      .then(handle =>
        fs('write', [
          handle,
          typeof chunk === 'string' ? new TextEncoder().encode(chunk) : chunk,
        ])
      )
      .then(() => callback(), err => callback(err as Error));
  }

  override _final(callback: (error?: Error | null) => void): void {
    this.#open
      .then(handle => fs('closeWrite', [handle]))
      .then(() => callback(), err => callback(err as Error));
  }

  override _destroy(
    error: Error | null,
    callback: (error?: Error | null) => void
  ): void {
    if (this.#handle != null) {
      void fs('closeWrite', [this.#handle]).catch(() => undefined);
    }
    callback(error);
  }
}

class BridgeReadStream extends Readable {
  #handle: number | undefined;
  #open: Promise<number>;
  #reading = false;

  constructor(path: string, options?: { start?: number; end?: number }) {
    super();
    this.#open = fs('openRead', [
      path,
      { start: options?.start, end: options?.end },
    ]).then(result => {
      this.#handle = (result as { handle: number }).handle;
      return this.#handle;
    });
    this.#open.catch(error => this.destroy(error as Error));
  }

  override _read(): void {
    if (this.#reading) {
      return;
    }
    this.#reading = true;
    this.#open
      .then(handle => fs('read', [handle]))
      .then(result => {
        this.#reading = false;
        const chunk = (result as { chunk: Uint8Array | null }).chunk;
        if (chunk == null) {
          this.push(null);
        } else {
          // Keep pulling while the consumer wants more.
          if (this.push(chunk)) {
            this._read();
          }
        }
      })
      .catch(error => {
        this.#reading = false;
        this.destroy(error as Error);
      });
  }

  override _destroy(
    error: Error | null,
    callback: (error?: Error | null) => void
  ): void {
    if (this.#handle != null) {
      void fs('closeRead', [this.#handle]).catch(() => undefined);
    }
    callback(error);
  }
}

export function createReadStream(
  path: string,
  options?: { start?: number; end?: number }
): Readable {
  return new BridgeReadStream(path, options);
}

export function createWriteStream(
  path: string,
  options?: { flags?: string; start?: number }
): Writable {
  return new BridgeWriteStream(path, options);
}

/**
 * FileHandle backed by the bridge. Signal's attachment download opens a file
 * (`fs.promises.open(path, 'w'|'r')`) then uses `.createWriteStream()` /
 * `.createReadStream()`. The bridge streams own their own server-side file
 * handles, so this wrapper is mostly a path+flags carrier.
 */
class BridgeFileHandle {
  #path: string;
  #flags: string;
  constructor(path: string, flags: string) {
    this.#path = path;
    this.#flags = flags;
  }

  createWriteStream(options?: { start?: number }): Writable {
    // 'a' appends, anything else truncates ('w').
    const flags = this.#flags.includes('a') ? 'a' : 'w';
    return new BridgeWriteStream(this.#path, { flags, start: options?.start });
  }

  createReadStream(options?: { start?: number; end?: number }): Readable {
    return new BridgeReadStream(this.#path, options);
  }

  async stat(): Promise<ReturnType<typeof makeStat>> {
    return makeStat((await fs('stat', [this.#path])) as StatResult);
  }

  async truncate(len = 0): Promise<void> {
    await fs('truncate', [this.#path, len]);
  }

  async readFile(): Promise<Uint8Array> {
    return fs('readFile', [this.#path]) as Promise<Uint8Array>;
  }

  async writeFile(data: Uint8Array | string): Promise<void> {
    await fs('writeFile', [this.#path, data]);
  }

  async sync(): Promise<void> {
    // Bridge writes are flushed on closeWrite; nothing to do here.
  }

  async close(): Promise<void> {
    // The read/write streams close their own server handles on end/destroy.
  }

  get fd(): number {
    return -1;
  }
}

export async function open(
  path: string,
  flags: string | number = 'r'
): Promise<BridgeFileHandle> {
  const f = typeof flags === 'string' ? flags : 'r';
  if (f.includes('w') || f.includes('a') || f.includes('+')) {
    // Ensure the parent dir + file exist, matching node's create-on-open.
    await fs('ensureFile', [path]);
  }
  return new BridgeFileHandle(path, f);
}

export const constants = {
  F_OK: 0,
  R_OK: 4,
  W_OK: 2,
  X_OK: 1,
};

function makeStat(result: StatResult): {
  size: number;
  isFile: () => boolean;
  isDirectory: () => boolean;
  mtimeMs: number;
} {
  if (result == null) {
    const err = new Error('ENOENT') as NodeJS.ErrnoException;
    err.code = 'ENOENT';
    throw err;
  }
  return {
    size: result.size,
    mtimeMs: result.mtimeMs,
    isFile: () => result.isFile,
    isDirectory: () => !result.isFile,
  };
}

export const promises = {
  statfs: stub('promises.statfs'),
  async readFile(path: string): Promise<Uint8Array> {
    return fs('readFile', [path]) as Promise<Uint8Array>;
  },
  async writeFile(path: string, data: Uint8Array | string): Promise<void> {
    await fs('writeFile', [path, data]);
  },
  async unlink(path: string): Promise<void> {
    await fs('unlink', [path]);
  },
  async mkdir(path: string): Promise<void> {
    await fs('mkdir', [path]);
  },
  readdir: stub('promises.readdir'),
  async stat(path: string): Promise<ReturnType<typeof makeStat>> {
    return makeStat((await fs('stat', [path])) as StatResult);
  },
  lstat: stub('promises.lstat'),
  async rename(from: string, to: string): Promise<void> {
    await fs('rename', [from, to]);
  },
  copyFile: stub('promises.copyFile'),
  appendFile: stub('promises.appendFile'),
  chmod: stub('promises.chmod'),
  rmdir: stub('promises.rmdir'),
  async rm(path: string): Promise<void> {
    await fs('rm', [path]);
  },
  open,
  async access(path: string): Promise<void> {
    const result = (await fs('stat', [path])) as StatResult;
    if (result == null) {
      const err = new Error('ENOENT') as NodeJS.ErrnoException;
      err.code = 'ENOENT';
      throw err;
    }
  },
  symlink: stub('promises.symlink'),
  readlink: stub('promises.readlink'),
  realpath: stub('promises.realpath'),
  mkdtemp: stub('promises.mkdtemp'),
  watch: stub('promises.watch'),
  constants,
};

export default {
  existsSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
  mkdirSync,
  readdirSync,
  statSync,
  lstatSync,
  renameSync,
  copyFileSync,
  appendFileSync,
  chmodSync,
  rmdirSync,
  rmSync,
  openSync,
  closeSync,
  readSync,
  writeSync,
  fstatSync,
  fsyncSync,
  truncateSync,
  ftruncateSync,
  accessSync,
  symlinkSync,
  readlinkSync,
  realpathSync,
  mkdtempSync,
  readFile,
  writeFile,
  unlink,
  mkdir,
  readdir,
  stat,
  lstat,
  rename,
  copyFile,
  appendFile,
  chmod,
  rmdir,
  rm,
  open,
  close,
  read,
  write,
  fstat,
  fsync,
  truncate,
  ftruncate,
  access,
  symlink,
  readlink,
  realpath,
  mkdtemp,
  watch,
  watchFile,
  unwatchFile,
  createReadStream,
  createWriteStream,
  constants,
  promises,
};
