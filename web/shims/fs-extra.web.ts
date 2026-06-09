// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser stand-in for `fs-extra` (pulled in by attachment/backup code).
 * Filesystem work happens on the bridge server in the web port; existence
 * checks resolve false so callers take their "missing file" paths, and
 * mutating operations throw a recognizable error.
 *
 * Also aliased for `graceful-fs`, whose monkey-patching of the (frozen)
 * fs shim namespace crashes at import time otherwise.
 */

function unsupported(name: string): (...args: Array<unknown>) => never {
  return () => {
    throw new Error(`SignalWebFsUnsupported: fs-extra.${name}`);
  };
}

function asyncUnsupported(name: string): (...args: Array<unknown>) => Promise<never> {
  return async () => {
    throw new Error(`SignalWebFsUnsupported: fs-extra.${name}`);
  };
}

export const exists = async (_path: string): Promise<boolean> => false;
export const pathExists = async (_path: string): Promise<boolean> => false;
export const pathExistsSync = (_path: string): boolean => false;
export const existsSync = (_path: string): boolean => false;

export const ensureFile = asyncUnsupported('ensureFile');
export const ensureDir = asyncUnsupported('ensureDir');
export const mkdirp = asyncUnsupported('mkdirp');
export const mkdirs = asyncUnsupported('mkdirs');
export const mkdir = asyncUnsupported('mkdir');
export const copy = asyncUnsupported('copy');
export const copyFile = asyncUnsupported('copyFile');
export const move = asyncUnsupported('move');
export const remove = asyncUnsupported('remove');
export const rm = asyncUnsupported('rm');
export const unlink = asyncUnsupported('unlink');
export const emptyDir = asyncUnsupported('emptyDir');
export const outputFile = asyncUnsupported('outputFile');
export const readFile = asyncUnsupported('readFile');
export const writeFile = asyncUnsupported('writeFile');
export const appendFile = asyncUnsupported('appendFile');
export const readJson = asyncUnsupported('readJson');
export const writeJson = asyncUnsupported('writeJson');
export const outputJson = asyncUnsupported('outputJson');
export const stat = asyncUnsupported('stat');
export const lstat = asyncUnsupported('lstat');
export const fstat = asyncUnsupported('fstat');
export const readdir = asyncUnsupported('readdir');
export const rename = asyncUnsupported('rename');
export const open = asyncUnsupported('open');
export const close = asyncUnsupported('close');
export const access = asyncUnsupported('access');
export const chmod = asyncUnsupported('chmod');
export const realpath = asyncUnsupported('realpath');
export const symlink = asyncUnsupported('symlink');
export const link = asyncUnsupported('link');
export const utimes = asyncUnsupported('utimes');
export const truncate = asyncUnsupported('truncate');
export const createReadStream = unsupported('createReadStream');
export const createWriteStream = unsupported('createWriteStream');
export const statSync = unsupported('statSync');
export const readFileSync = unsupported('readFileSync');
export const writeFileSync = unsupported('writeFileSync');
export const mkdirSync = unsupported('mkdirSync');
export const readdirSync = unsupported('readdirSync');
export const constants = {
  F_OK: 0,
  R_OK: 4,
  W_OK: 2,
  X_OK: 1,
};
export const promises = {
  readFile: asyncUnsupported('promises.readFile'),
  writeFile: asyncUnsupported('promises.writeFile'),
  stat: asyncUnsupported('promises.stat'),
  mkdir: asyncUnsupported('promises.mkdir'),
  readdir: asyncUnsupported('promises.readdir'),
  unlink: asyncUnsupported('promises.unlink'),
  rename: asyncUnsupported('promises.rename'),
  access: asyncUnsupported('promises.access'),
  open: asyncUnsupported('promises.open'),
};

export default {
  exists,
  pathExists,
  pathExistsSync,
  existsSync,
  ensureFile,
  ensureDir,
  mkdirp,
  mkdirs,
  mkdir,
  copy,
  copyFile,
  move,
  remove,
  rm,
  unlink,
  emptyDir,
  outputFile,
  readFile,
  writeFile,
  appendFile,
  readJson,
  writeJson,
  outputJson,
  stat,
  lstat,
  fstat,
  readdir,
  rename,
  open,
  close,
  access,
  chmod,
  realpath,
  symlink,
  link,
  utimes,
  truncate,
  createReadStream,
  createWriteStream,
  statSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  constants,
  promises,
};
