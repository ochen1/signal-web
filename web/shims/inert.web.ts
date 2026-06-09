// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Inert Proxy-based default export for browser-unsupported native modules:
 * @napi-rs/canvas, fs-xattr, mac-screen-capture-permissions,
 * @indutny/mac-screen-share, @indutny/simple-windows-notifications,
 * @signalapp/windows-ucv, @signalapp/mute-state-change, original-fs,
 * mocha, sass, node-gyp-build, proxy-agent, https-proxy-agent,
 * socks-proxy-agent.
 *
 * The Proxy intercepts any property access / call and returns another Proxy
 * or undefined, so code that merely imports and checks for availability
 * won't throw. Code that actually calls non-trivial methods will get
 * silent no-ops.
 *
 * Because rolldown needs static named exports, modules that import specific
 * names re-export from here using named export aliases.
 */

function makeInert(name: string): unknown {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handler: ProxyHandler<any> = {
    get(target, prop) {
      if (prop === Symbol.toPrimitive) return () => 0;
      if (prop === 'default') return target;
      if (prop === '__esModule') return true;
      if (prop === 'then') return undefined; // prevent Promise resolution
      return makeInert(`${name}.${String(prop)}`);
    },
    apply(_target, _this, _args) {
      return makeInert(`${name}()`);
    },
    construct(_target, _args) {
      return makeInert(`new ${name}()`);
    },
  };
  return new Proxy(function InertStub() {}, handler);
}

const inert = makeInert('inert');

export default inert;

// ---- Named exports for specific packages ----

// @napi-rs/canvas
export const createCanvas = makeInert('@napi-rs/canvas.createCanvas');
export const loadImage = makeInert('@napi-rs/canvas.loadImage');
export const Canvas = makeInert('@napi-rs/canvas.Canvas');
export const Image = makeInert('@napi-rs/canvas.Image');
export const DOMMatrix = makeInert('@napi-rs/canvas.DOMMatrix');
export const ImageData = makeInert('@napi-rs/canvas.ImageData');
export const Path2D = makeInert('@napi-rs/canvas.Path2D');
export const GlobalFonts = makeInert('@napi-rs/canvas.GlobalFonts');

// fs-xattr
export const get = makeInert('fs-xattr.get');
export const set = makeInert('fs-xattr.set');
export const remove = makeInert('fs-xattr.remove');
export const list = makeInert('fs-xattr.list');

// mac-screen-capture-permissions
export const hasScreenCapturePermission = () => false;
export const openSystemPreferences = () => Promise.resolve();

// node-gyp-build
export const nodeGypBuild = makeInert('node-gyp-build');

// proxy-agent / https-proxy-agent / socks-proxy-agent
export class ProxyAgent { constructor() {} }
export class HttpsProxyAgent { constructor() {} }
export class SocksProxyAgent { constructor() {} }

// mocha
export const describe = makeInert('mocha.describe');
export const it = makeInert('mocha.it');
export const before = makeInert('mocha.before');
export const after = makeInert('mocha.after');
export const beforeEach = makeInert('mocha.beforeEach');
export const afterEach = makeInert('mocha.afterEach');
export const reporters = makeInert('mocha.reporters');
export const interfaces = makeInert('mocha.interfaces');
export const Suite = makeInert('mocha.Suite');
export const Test = makeInert('mocha.Test');
export const Runner = makeInert('mocha.Runner');
export const Mocha = makeInert('mocha.Mocha');

// sass
export const compile = makeInert('sass.compile');
export const compileString = makeInert('sass.compileString');
export const compileAsync = makeInert('sass.compileAsync');

// @signalapp/windows-ucv, @signalapp/mute-state-change, @indutny/*
export const connect = makeInert('connect');
export const isVoiceActivity = makeInert('isVoiceActivity');
export const startMuteStateListener = makeInert('startMuteStateListener');
export const stopMuteStateListener = makeInert('stopMuteStateListener');
export const subscribe = makeInert('subscribe');
export const setIsMuted = makeInert('setIsMuted');
export const unsubscribe = makeInert('unsubscribe');

// desktopCapturer (@indutny/mac-screen-share)
export const getSources = makeInert('desktopCapturer.getSources');
export const DesktopCapturerSource = makeInert('DesktopCapturerSource');
export const MediaAccessStatus = makeInert('MediaAccessStatus');
export const askForMediaAccess = makeInert('askForMediaAccess');
export const getMediaAccessStatus = makeInert('getMediaAccessStatus');
