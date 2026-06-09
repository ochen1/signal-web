// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser replacement for ts/util/rotatingPinoDest.node.ts. Desktop rotates
 * pino log files on disk; in the browser we forward each line to the
 * devtools console and keep a bounded in-memory ring buffer so the debug
 * log UI has something to show.
 */

import { Writable } from 'readable-stream';

const RING_BUFFER_LIMIT = 5_000;

export const webLogBuffer: Array<string> = [];

const LEVEL_TO_CONSOLE: Record<number, 'debug' | 'info' | 'warn' | 'error'> = {
  10: 'debug',
  20: 'debug',
  30: 'info',
  40: 'warn',
  50: 'error',
  60: 'error',
};

function emitLine(line: string): void {
  if (line.trim().length === 0) {
    return;
  }
  webLogBuffer.push(line);
  if (webLogBuffer.length > RING_BUFFER_LIMIT) {
    webLogBuffer.splice(0, webLogBuffer.length - RING_BUFFER_LIMIT);
  }
  try {
    const parsed = JSON.parse(line) as { level?: number; msg?: string };
    const method = LEVEL_TO_CONSOLE[parsed.level ?? 30] ?? 'info';
    // eslint-disable-next-line no-console
    console[method](parsed.msg ?? line);
  } catch {
    // eslint-disable-next-line no-console
    console.log(line);
  }
}

export type RotatingPinoDestOptionsType = Readonly<{
  logFile: string;
  maxSavedLogFiles?: number;
  interval?: number;
  size?: string;
}>;

export function createRotatingPinoDest(
  _options: RotatingPinoDestOptionsType
): Writable {
  let carry = '';
  const stream = new Writable({
    write(chunk: unknown, _enc: string, callback: () => void) {
      const text =
        typeof chunk === 'string'
          ? chunk
          : new TextDecoder().decode(chunk as Uint8Array);
      const combined = carry + text;
      const lines = combined.split('\n');
      carry = lines.pop() ?? '';
      for (const line of lines) {
        emitLine(line);
      }
      callback();
    },
  });
  return stream;
}
