// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser shim for node:url.
 */

export const URL = globalThis.URL;
export const URLSearchParams = globalThis.URLSearchParams;

export function pathToFileURL(p: string): URL {
  if (p.startsWith('/')) return new globalThis.URL('file://' + p);
  return new globalThis.URL('file:///' + p.replace(/\\/g, '/'));
}

export function fileURLToPath(url: string | URL): string {
  const u = typeof url === 'string' ? new globalThis.URL(url) : url;
  if (u.protocol !== 'file:') {
    throw new Error(`url shim: not a file URL: ${u.href}`);
  }
  return decodeURIComponent(u.pathname);
}

export function format(urlObject: Record<string, unknown> | string): string {
  if (typeof urlObject === 'string') return urlObject;
  const { protocol, slashes, auth, host, hostname, port, pathname, path, search, query, hash } = urlObject as Record<string, string | undefined>;
  let result = '';
  if (protocol) result += protocol;
  if (slashes || (protocol && (protocol === 'http:' || protocol === 'https:'))) result += '//';
  if (auth) result += auth + '@';
  if (host) { result += host; }
  else if (hostname) { result += hostname; if (port) result += ':' + port; }
  if (pathname) result += pathname;
  else if (path) result += path;
  if (search) result += search;
  else if (query && typeof query === 'object') {
    result += '?' + new URLSearchParams(query as Record<string, string>).toString();
  }
  if (hash) result += hash;
  return result;
}

export function parse(urlStr: string, _parseQueryString?: boolean): Record<string, string | null> {
  try {
    const u = new globalThis.URL(urlStr);
    return {
      href: u.href,
      protocol: u.protocol,
      host: u.host,
      hostname: u.hostname,
      port: u.port || null,
      pathname: u.pathname,
      path: u.pathname + u.search,
      search: u.search || null,
      query: u.search ? u.search.slice(1) : null,
      hash: u.hash || null,
      auth: null,
    };
  } catch {
    return { href: urlStr, protocol: null, host: null, hostname: null, port: null, pathname: null, path: null, search: null, query: null, hash: null, auth: null };
  }
}

export function resolve(from: string, to: string): string {
  return new globalThis.URL(to, from).href;
}

export default {
  URL,
  URLSearchParams,
  pathToFileURL,
  fileURLToPath,
  format,
  parse,
  resolve,
};
