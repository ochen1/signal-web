// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser replacement for 'node-fetch'.
 *
 * - Same-origin and relative URLs pass through directly to native fetch.
 * - Cross-origin http(s) URLs are rewritten to /api/proxy?url=<encoded>
 *   so they go through the bridge server's allowlisted forwarder.
 * - Exports the browser globals as Headers/Request/Response.
 */

export { Request } from './fetch-globals.web.ts';
export {
  NodeHeaders as Headers,
  NodeResponse as Response,
} from './node-fetch-compat.web.ts';

import { NodeResponse } from './node-fetch-compat.web.ts';

export class FetchError extends Error {
  type: string;
  code?: string;
  errno?: string;
  constructor(message: string, type: string, systemError?: { code?: string; errno?: string }) {
    super(message);
    this.name = 'FetchError';
    this.type = type;
    if (systemError) {
      this.code = systemError.code;
      this.errno = systemError.errno;
    }
  }
}

export class AbortError extends Error {
  constructor(message = 'The operation was aborted.') {
    super(message);
    this.name = 'AbortError';
  }
}

export type { RequestInit, RequestInfo, BodyInit } from './fetch-globals.web.ts';

function rewriteUrl(url: string): string {
  // Absolute http/https URL?
  try {
    if (typeof location === 'undefined') return url;
    const parsed = new URL(url);
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        parsed.origin !== location.origin) {
      // Route through the server proxy
      return `/api/proxy?url=${encodeURIComponent(url)}`;
    }
  } catch {
    // Relative URL or non-parseable — leave as-is
  }
  return url;
}

async function nodeFetch(
  input: string | Request,
  init?: RequestInit
): Promise<NodeResponse> {
  const url = typeof input === 'string' ? input : input.url;
  const rewritten = rewriteUrl(url);
  const requestInput: RequestInfo = typeof input === 'string'
    ? rewritten
    : new Request(rewritten, init ? undefined : input);
  const browserResponse = await fetch(requestInput, init);
  // Wrap so callers get node-fetch's headers.raw() / .buffer() / Node body.
  return NodeResponse.fromBrowser(browserResponse);
}

export default nodeFetch;
