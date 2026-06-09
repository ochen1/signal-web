// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Generic throwing stub for node-only modules that should never be reached
 * in the browser renderer: worker_threads, child_process, net, tls, dns,
 * http2, vm, module, perf_hooks, tty, http, https, etc.
 *
 * Each module alias points here; named exports provide typed stubs.
 * The default export is a Proxy that swallows property access.
 */

function makeStub(label: string): (...args: Array<unknown>) => never {
  return (..._args) => {
    throw new Error(
      `signal-web: '${label}' is not available in the browser bundle. ` +
      `This code path should not be reached during normal UI operation.`
    );
  };
}

// ---- worker_threads ----
export class Worker { constructor() { throw new Error('worker_threads.Worker unavailable in browser'); } }
export const isMainThread = true;
export const parentPort = null;
export const threadId = 0;
export const workerData = null;
export const receiveMessageOnPort = makeStub('worker_threads.receiveMessageOnPort');
export class MessageChannel { constructor() { throw new Error('worker_threads.MessageChannel unavailable in browser'); } }
export class MessagePort { constructor() { throw new Error('worker_threads.MessagePort unavailable in browser'); } }

// ---- child_process ----
export const spawn = makeStub('child_process.spawn');
export const exec = makeStub('child_process.exec');
export const execSync = makeStub('child_process.execSync');
export const execFile = makeStub('child_process.execFile');
export const fork = makeStub('child_process.fork');
export const spawnSync = makeStub('child_process.spawnSync');

// ---- net ----
export const createServer = makeStub('net.createServer');
export const createConnection = makeStub('net.createConnection');
export const connect = makeStub('net.connect');
export class Socket { constructor() { throw new Error('net.Socket unavailable in browser'); } }
export class Server { constructor() { throw new Error('net.Server unavailable in browser'); } }

// ---- tls ----
export const createSecureContext = makeStub('tls.createSecureContext');
export class TLSSocket { constructor() { throw new Error('tls.TLSSocket unavailable in browser'); } }
export class SecureContext { constructor() { throw new Error('tls.SecureContext unavailable in browser'); } }

// ---- dns ----
export const resolve = makeStub('dns.resolve');
export const lookup = makeStub('dns.lookup');
export const resolve4 = makeStub('dns.resolve4');
export const resolve6 = makeStub('dns.resolve6');
export const promises = {
  resolve: makeStub('dns.promises.resolve'),
  lookup: makeStub('dns.promises.lookup'),
};

// ---- http / https ----
export class Agent { constructor() {} }
export const get = makeStub('http.get');
export const request = makeStub('http.request');

// ---- vm ----
export const runInThisContext = makeStub('vm.runInThisContext');
export const runInNewContext = makeStub('vm.runInNewContext');
export const createContext = makeStub('vm.createContext');
export class Script { constructor() { throw new Error('vm.Script unavailable in browser'); } }

// ---- module ----
export const createRequire = makeStub('module.createRequire');
export class Module { constructor() { throw new Error('module.Module unavailable in browser'); } }

// ---- perf_hooks ----
export const performance = globalThis.performance;
export class PerformanceObserver { constructor() { throw new Error('perf_hooks.PerformanceObserver unavailable in browser'); } }
export const createHistogram = makeStub('perf_hooks.createHistogram');
export const monitorEventLoopDelay = makeStub('perf_hooks.monitorEventLoopDelay');

// ---- tty ----
export const isatty = () => false;
export class ReadStream { constructor() { throw new Error('tty.ReadStream unavailable in browser'); } }
export class WriteStream { constructor() { throw new Error('tty.WriteStream unavailable in browser'); } }

// ---- http2 ----
export const createSecureServer = makeStub('http2.createSecureServer');
export const http2connect = makeStub('http2.connect');

// ---- readline ----
export const createInterface = makeStub('readline.createInterface');

// ---- assert/strict ----
export const strict = makeStub('assert.strict');

// ---- Default export (Proxy for imports like: import tls from 'node:tls') ----
const stubDefault: Record<string, unknown> = {
  Worker, isMainThread, parentPort, threadId, workerData,
  receiveMessageOnPort, MessageChannel, MessagePort,
  spawn, exec, execSync, execFile, fork, spawnSync,
  createServer, createConnection, connect, Socket, Server,
  createSecureContext, TLSSocket, SecureContext,
  resolve, lookup, resolve4, resolve6, promises,
  Agent, get, request,
  runInThisContext, runInNewContext, createContext, Script,
  createRequire, Module,
  performance, PerformanceObserver, createHistogram, monitorEventLoopDelay,
  isatty, ReadStream, WriteStream,
  createSecureServer,
  createInterface,
};

export default stubDefault;
