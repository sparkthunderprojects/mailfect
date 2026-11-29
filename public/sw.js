// Minimal service worker: makes the app installable and shows a friendly page when offline.
// It deliberately caches nothing from the dashboard, so private data never sits in a cache.
self.addEventListener('install', (e) => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:16px Arial;text-align:center;margin-top:20vh"><h2>You are offline</h2><p>Sparkcampaign needs a connection. Try again when you are back online.</p>', { headers: { 'content-type': 'text/html' } })));
});
