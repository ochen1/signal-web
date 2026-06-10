// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Web replacement for ts/util/getLocalAttachmentUrl.std.ts.
 *
 * Upstream builds `attachment://v{1,2}/<path>?...` URLs handled by an Electron
 * protocol handler. Browsers cannot fetch a custom URL scheme, so we instead
 * emit a RELATIVE, same-origin HTTP URL:
 *
 *   /api/attachment/v{1,2}/<encoded path>?key=&size=&contentType=&disposition=...
 *
 * served by web/server/attachments.node.ts (decrypts + range support).
 *
 * Everything else — which params are set, for which dispositions, and the
 * strictAssert/throw guards — mirrors the upstream file EXACTLY so behavior is
 * identical. Only the base URL changes (and the path is percent-encoded
 * per-segment, since it now rides in an HTTP path instead of a custom-scheme
 * host-less URL).
 *
 * Aliased in via FILE_REMAPS in rolldown.web.config.ts (suffix
 * `util/getLocalAttachmentUrl.std.ts`). Upstream is left untouched so desktop
 * keeps using attachment://.
 */

import lodash from 'lodash';
import { strictAssert } from '../../ts/util/assert.std.ts';

import type { AttachmentType } from '../../ts/types/Attachment.std.ts';

const { isNumber } = lodash;

export enum AttachmentDisposition {
  Attachment = 'attachment',
  AvatarData = 'avatarData',
  Draft = 'draft',
  Download = 'download',
  Sticker = 'sticker',
  Temporary = 'temporary',
}

export type GetLocalAttachmentUrlOptionsType = Readonly<{
  disposition?: AttachmentDisposition;
}>;

export function getLocalAttachmentUrl(
  attachment: Partial<
    Pick<
      AttachmentType,
      | 'contentType'
      | 'digest'
      | 'plaintextHash'
      | 'downloadPath'
      | 'incrementalMac'
      | 'chunkSize'
      | 'key'
      | 'localKey'
      | 'path'
      | 'size'
      | 'version'
      | 'copied'
    >
  >,
  {
    disposition = AttachmentDisposition.Attachment,
  }: GetLocalAttachmentUrlOptionsType = {}
): string {
  let { path } = attachment;

  if (disposition === AttachmentDisposition.Download) {
    strictAssert(
      attachment.incrementalMac && attachment.chunkSize,
      'To view downloads, must have incrementalMac/chunkSize'
    );
    path = attachment.downloadPath;
  }

  strictAssert(path != null, `${disposition} attachment was missing path`);

  // Fix Windows paths
  path = path.replace(/\\/g, '/');

  // Percent-encode each path segment so it is safe inside an HTTP path. The
  // server decodes each segment with decodeURIComponent.
  const encodedPath = path
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/');

  let url: URL;
  // Base origin is throwaway — we only return pathname + search (relative).
  if (disposition === AttachmentDisposition.Download) {
    url = new URL(`/api/attachment/v2/${encodedPath}`, 'http://x');
  } else if (attachment.version !== 2) {
    url = new URL(`/api/attachment/v1/${encodedPath}`, 'http://x');
  } else {
    url = new URL(
      `/api/attachment/v${attachment.version}/${encodedPath}`,
      'http://x'
    );
    if (attachment.localKey != null) {
      url.searchParams.set('key', attachment.localKey);
    }
  }

  if (attachment.size != null) {
    url.searchParams.set('size', attachment.size.toString());
  }

  if (attachment.contentType != null) {
    url.searchParams.set('contentType', attachment.contentType);
  }

  if (disposition !== AttachmentDisposition.Attachment) {
    url.searchParams.set('disposition', disposition);
  }

  if (disposition === AttachmentDisposition.Download) {
    if (!attachment.key) {
      throw new Error('getLocalAttachmentUrl: Missing attachment key!');
    }
    url.searchParams.set('key', attachment.key);

    // Attachments restored from backup / link & sync may have plaintextHash but not
    // digest
    if (attachment.plaintextHash) {
      url.searchParams.set('plaintextHash', attachment.plaintextHash);
    } else if (attachment.digest) {
      url.searchParams.set('digest', attachment.digest);
    } else {
      throw new Error(
        'getLocalAttachmentUrl: Missing attachment plaintextHash and digest!'
      );
    }

    if (!attachment.incrementalMac) {
      throw new Error(
        'getLocalAttachmentUrl: Missing attachment incrementalMac!'
      );
    }
    url.searchParams.set('incrementalMac', attachment.incrementalMac);

    if (!isNumber(attachment.chunkSize)) {
      throw new Error(
        'getLocalAttachmentUrl: Missing attachment incrementalMac!'
      );
    }
    url.searchParams.set('chunkSize', attachment.chunkSize.toString());
  }

  // For weak references (e.g. copied quotes) don't error if path is missing
  if (attachment.copied) {
    url.searchParams.set('weakReference', '1');
  }

  // Return a clean relative, same-origin URL.
  return url.pathname + url.search;
}
