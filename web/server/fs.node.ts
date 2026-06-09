// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * fs namespace handler: attachment/file operations.
 *
 * Creates required subdirectories under the data dir at startup.
 * Unknown operations return a structured unsupported error.
 */

import { mkdirSync, existsSync, readFileSync, writeFileSync, unlinkSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ATTACHMENT_DIRS = [
  'attachments.noindex',
  'attachments.noindex/attachment-downloads',
  'temp',
  'drafts',
  'stickers',
  'downloads',
  'avatars',
  'profileAvatars',
  'groupAvatars',
  'badgeImages',
  'wallpapers',
  'sqlcipher-new',
];

let _dataDir = '';
const _warnedMethods = new Set<string>();

export function initFs(dataDir: string): void {
  _dataDir = dataDir;
  for (const dir of ATTACHMENT_DIRS) {
    mkdirSync(join(dataDir, dir), { recursive: true });
  }
}

function unsupportedError(method: string): Error {
  const err = new Error(`fs operation not supported in Signal Web: ${method}`);
  err.name = 'SignalWebUnsupportedFs';
  return err;
}

function warnOnce(method: string): void {
  if (!_warnedMethods.has(method)) {
    _warnedMethods.add(method);
    console.warn(`[fs] Unknown method (will return unsupported error): ${method}`);
  }
}

export async function handleFsCall(
  method: string,
  args: ReadonlyArray<unknown>
): Promise<unknown> {
  // Basic attachment path operations
  if (method === 'getAttachmentPath') {
    return join(_dataDir, 'attachments.noindex');
  }
  if (method === 'getTempPath') {
    return join(_dataDir, 'temp');
  }
  if (method === 'getDraftPath') {
    return join(_dataDir, 'drafts');
  }
  if (method === 'getStickerPath') {
    return join(_dataDir, 'stickers');
  }
  if (method === 'getDownloadsPath') {
    return join(_dataDir, 'downloads');
  }
  if (method === 'getAvatarPath') {
    return join(_dataDir, 'avatars');
  }
  if (method === 'getBadgeImagePath') {
    return join(_dataDir, 'badgeImages');
  }

  // Existence check
  if (method === 'exists') {
    const p = args[0];
    if (typeof p === 'string') return existsSync(p);
    return false;
  }

  // Unknown — return structured error
  warnOnce(method);
  throw unsupportedError(method);
}
