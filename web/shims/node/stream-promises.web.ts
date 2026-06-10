// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser shim for node:stream/promises.
 *
 * Uses readable-stream's REAL promise-based pipeline/finished — not a
 * hand-rolled wrapper around the callback pipeline. The callback form
 * treats its last argument as the completion callback, so a trailing
 * options object (e.g. `pipeline(a, b, c, { signal })`, which Signal's
 * backup import uses) would be misread as a pipeline stage — surfacing as
 * "pipeline … Received an instance of Object".
 */

import rs from 'readable-stream';

const promises = (rs as unknown as {
  promises: {
    pipeline: (...args: Array<unknown>) => Promise<void>;
    finished: (...args: Array<unknown>) => Promise<void>;
  };
}).promises;

export const pipeline = promises.pipeline;
export const finished = promises.finished;

export default { pipeline, finished };
