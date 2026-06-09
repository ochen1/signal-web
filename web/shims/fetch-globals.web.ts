// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

// Re-export browser globals as named exports for type compatibility
export const Headers = globalThis.Headers;
export const Request = globalThis.Request;
export const Response = globalThis.Response;

export type RequestInit = globalThis.RequestInit;
export type RequestInfo = globalThis.RequestInfo;
export type BodyInit = globalThis.BodyInit;
