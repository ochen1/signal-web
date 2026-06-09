// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Minimal browser shim for node:querystring via URLSearchParams.
 */

export function stringify(obj: Record<string, unknown>, _sep?: string, _eq?: string): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(obj)) {
    if (Array.isArray(value)) {
      for (const v of value) params.append(key, String(v));
    } else if (value != null) {
      params.append(key, String(value));
    }
  }
  return params.toString();
}

export function parse(str: string, _sep?: string, _eq?: string): Record<string, string | Array<string>> {
  const params = new URLSearchParams(str);
  const result: Record<string, string | Array<string>> = {};
  for (const key of params.keys()) {
    const values = params.getAll(key);
    result[key] = values.length === 1 ? values[0] : values;
  }
  return result;
}

export const encode = stringify;
export const decode = parse;
export const escape = encodeURIComponent;
export const unescape = decodeURIComponent;

export default { stringify, parse, encode, decode, escape, unescape };
