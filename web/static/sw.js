// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Signal Web service worker: keeps the app shell available offline.
 *
 * - /api/* is never touched (bridge traffic must hit the server).
 * - Navigations and static assets are network-first with cache fallback,
 *   so deploys take effect immediately but the shell still loads offline.
 */

const CACHE_NAME = 'signal-web-shell-v1';

const PRECACHE_URLS = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/bundles-web/boot.js',
  '/bundles-web/app.js',
  '/stylesheets/manifest.css',
  '/stylesheets/tailwind.css',
  '/stylesheets/quill.css',
];

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // Best-effort precache; individual failures must not block install.
      await Promise.allSettled(PRECACHE_URLS.map(url => cache.add(url)));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter(name => name.startsWith('signal-web-') && name !== CACHE_NAME)
          .map(name => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  if (event.request.method !== 'GET') {
    return;
  }
  if (url.origin !== self.location.origin) {
    return;
  }
  // Bridge / RPC traffic is online-only by definition.
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(event.request);
        if (response.ok) {
          await cache.put(event.request, response.clone());
        }
        return response;
      } catch (error) {
        const cached = await cache.match(event.request, {
          ignoreSearch: event.request.mode === 'navigate',
        });
        if (cached != null) {
          return cached;
        }
        if (event.request.mode === 'navigate') {
          const shell = await cache.match('/');
          if (shell != null) {
            return shell;
          }
        }
        throw error;
      }
    })()
  );
});
