/* Lil Nev service worker: cache the app shell only. NEVER cache API/worker calls. */
const CACHE = "lilnev-shell-v2";
const SHELL = ["./", "index.html", "styles.css?v=2", "app.js?v=2", "sprint.js?v=2", "assets.js", "manifest.json", "icon.svg"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return; // worker/API: network only, never cached
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(cache => cache.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request)));
});
