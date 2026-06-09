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

import { bridge } from '../bridge/client.web.ts';
import nodeFs from './node/fs.web.ts';

function bridgeFs(method: string, args: ReadonlyArray<unknown>): Promise<unknown> {
  return bridge.invoke('fs', method, args);
}

function asyncUnsupported(name: string): (...args: Array<unknown>) => Promise<never> {
  return async () => {
    throw new Error(`SignalWebFsUnsupported: fs-extra.${name}`);
  };
}

function unsupported(name: string): (...args: Array<unknown>) => never {
  return () => {
    throw new Error(`SignalWebFsUnsupported: fs-extra.${name}`);
  };
}

export const exists = async (path: string): Promise<boolean> =>
  Boolean(await bridgeFs('exists', [path]));
export const pathExists = exists;
export const pathExistsSync = (_path: string): boolean => false;
export const existsSync = (_path: string): boolean => false;

export const ensureFile = async (path: string): Promise<void> => {
  await bridgeFs('ensureFile', [path]);
};
export const ensureDir = async (path: string): Promise<void> => {
  await bridgeFs('mkdir', [path]);
};
export const mkdirp = ensureDir;
export const mkdirs = ensureDir;
export const mkdir = ensureDir;
export const remove = async (path: string): Promise<void> => {
  await bridgeFs('rm', [path]);
};
export const rm = remove;
export const unlink = async (path: string): Promise<void> => {
  await bridgeFs('unlink', [path]);
};
export const rename = async (from: string, to: string): Promise<void> => {
  await bridgeFs('rename', [from, to]);
};
export const readFile = nodeFs.promises.readFile;
export const writeFile = nodeFs.promises.writeFile;
export const stat = nodeFs.promises.stat;
export const access = nodeFs.promises.access;
export const createReadStream = nodeFs.createReadStream;
export const createWriteStream = nodeFs.createWriteStream;

export const copy = asyncUnsupported('copy');
export const copyFile = asyncUnsupported('copyFile');
export const move = asyncUnsupported('move');
export const emptyDir = asyncUnsupported('emptyDir');
export const outputFile = asyncUnsupported('outputFile');
export const appendFile = asyncUnsupported('appendFile');
export const readJson = asyncUnsupported('readJson');
export const writeJson = asyncUnsupported('writeJson');
export const outputJson = asyncUnsupported('outputJson');
export const lstat = asyncUnsupported('lstat');
export const fstat = asyncUnsupported('fstat');
export const readdir = asyncUnsupported('readdir');
export const open = asyncUnsupported('open');
export const close = asyncUnsupported('close');
export const chmod = asyncUnsupported('chmod');
export const realpath = asyncUnsupported('realpath');
export const symlink = asyncUnsupported('symlink');
export const link = asyncUnsupported('link');
export const utimes = asyncUnsupported('utimes');
export const truncate = asyncUnsupported('truncate');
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
export const promises = nodeFs.promises;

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
