// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser shim for node:os.
 */

function detectPlatform(): string {
  if (typeof navigator === 'undefined') return 'linux';
  const ua = navigator.userAgent || '';
  if (/Mac/i.test(ua)) return 'darwin';
  if (/Win/i.test(ua)) return 'win32';
  if (/Linux/i.test(ua)) return 'linux';
  return 'linux';
}

export function platform(): string {
  return detectPlatform();
}

export function release(): string {
  return '0.0.0';
}

export function tmpdir(): string {
  return '/tmp';
}

export function homedir(): string {
  return '/';
}

export function hostname(): string {
  if (typeof location !== 'undefined') return location.hostname;
  return 'localhost';
}

export function cpus(): Array<unknown> {
  return [];
}

export function totalmem(): number {
  return 0;
}

export function freemem(): number {
  return 0;
}

export function loadavg(): Array<number> {
  return [0, 0, 0];
}

export function uptime(): number {
  return 0;
}

export function endianness(): string {
  return 'LE';
}

export function type(): string {
  const p = platform();
  if (p === 'darwin') return 'Darwin';
  if (p === 'win32') return 'Windows_NT';
  return 'Linux';
}

export function arch(): string {
  return 'arm64';
}

export function networkInterfaces(): Record<string, unknown> {
  return {};
}

export function userInfo(): Record<string, unknown> {
  return {
    username: 'user',
    uid: 0,
    gid: 0,
    shell: '/bin/sh',
    homedir: '/',
  };
}

export const EOL = '\n';

export default {
  platform,
  release,
  tmpdir,
  homedir,
  hostname,
  cpus,
  totalmem,
  freemem,
  loadavg,
  uptime,
  endianness,
  type,
  arch,
  networkInterfaces,
  userInfo,
  EOL,
};
