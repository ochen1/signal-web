// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser app bundle entry point.
 * (1) Install globals (Buffer, process, global, setImmediate) before any
 *     upstream Signal code runs.
 * (2) Load the main preload bundle.
 */

import './shims/globals-prelude.web.ts';
import '../ts/windows/main/preload.preload.ts';
