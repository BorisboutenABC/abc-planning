// ABC Planning — service worker: app snel openen, altijd de nieuwste versie als er internet is.
const CACHE = 'abc-planning-v76';
const SHELL = ['./', 'index.html', 'crew.html', 'data.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Alleen de eigen app-bestanden; Google-login en de Sheets-API gaan altijd rechtstreeks.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Netwerk eerst, maar nooit blijven hangen: na 3 seconden zonder antwoord de bewaarde versie tonen.
  const saved = () => caches.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === 'navigate' ? caches.match(url.pathname.endsWith('crew.html') ? 'crew.html' : 'index.html') : undefined));
  const net = fetch(e.request, { cache: 'no-store' }).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {}));
    }
    return res;
  });
  const slow = new Promise((resolve) => setTimeout(resolve, 3000)).then(saved).then((r) => r || net);
  e.respondWith(Promise.race([net.then((res) => (res.status >= 500 ? saved().then((r) => r || res) : res)), slow]).catch(() => saved().then((r) => r || Response.error())));
});
