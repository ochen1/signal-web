// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser shim for node:fs. All operations throw SignalWebFsUnsupported
 * except existsSync() which returns false.
 *
 * Attachment file ops are handled server-side via the fs bridge namespace;
 * this shim is only reached for code paths that try to use fs directly in
 * the renderer.
 */

function unsupported(fn: string): never {
  throw Object.assign(new Error(`SignalWebFsUnsupported: ${fn}`), {
    name: 'SignalWebFsUnsupported',
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const stub = (name: string) => (..._args: Array<any>): never => unsupported(name);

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

export const readFile = stub('readFile');
export const writeFile = stub('writeFile');
export const unlink = stub('unlink');
export const mkdir = stub('mkdir');
export const readdir = stub('readdir');
export const stat = stub('stat');
export const lstat = stub('lstat');
export const rename = stub('rename');
export const copyFile = stub('copyFile');
export const appendFile = stub('appendFile');
export const chmod = stub('chmod');
export const rmdir = stub('rmdir');
export const rm = stub('rm');
export const open = stub('open');
export const close = stub('close');
export const read = stub('read');
export const write = stub('write');
export const fstat = stub('fstat');
export const fsync = stub('fsync');
export const truncate = stub('truncate');
export const ftruncate = stub('ftruncate');
export const access = stub('access');
export const symlink = stub('symlink');
export const readlink = stub('readlink');
export const realpath = stub('realpath');
export const mkdtemp = stub('mkdtemp');
export const watch = stub('watch');
export const watchFile = stub('watchFile');
export const unwatchFile = stub('unwatchFile');
export const statfs = stub('statfs');

export function createReadStream(_path: unknown, _options?: unknown): never {
  return unsupported('createReadStream');
}

export function createWriteStream(_path: unknown, _options?: unknown): never {
  return unsupported('createWriteStream');
}

export const constants = {
  F_OK: 0,
  R_OK: 4,
  W_OK: 2,
  X_OK: 1,
};

export const promises = {
  statfs: stub('promises.statfs'),
  readFile: stub('promises.readFile'),
  writeFile: stub('promises.writeFile'),
  unlink: stub('promises.unlink'),
  mkdir: stub('promises.mkdir'),
  readdir: stub('promises.readdir'),
  stat: stub('promises.stat'),
  lstat: stub('promises.lstat'),
  rename: stub('promises.rename'),
  copyFile: stub('promises.copyFile'),
  appendFile: stub('promises.appendFile'),
  chmod: stub('promises.chmod'),
  rmdir: stub('promises.rmdir'),
  rm: stub('promises.rm'),
  open: stub('promises.open'),
  access: stub('promises.access'),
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
