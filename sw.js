/* Lil Nev service worker: cache the app shell only. os3d.js + vendor/three are lazy (OS View only), runtime-cached on first fetch, never precached. NEVER cache API/worker calls.
   Periodic sync (where the browser genuinely supports it) checks mirrored
   reminders and notifies for due ones. Browser controls timing (~12h min);
   this is a backup check, not a minute-accurate scheduler. */
const CACHE = "lilnev-shell-v9";
const SHELL = ["./", "index.html", "styles.css?v=7", "osview.css?v=2", "app.js?v=6", "sprint.js?v=6", "gaps.js?v=6", "limit.js?v=6", "crypto.js?v=1", "osview.js?v=3", "assets.js", "manifest.json", "icon.svg"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== "lilnev-data").map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return; // worker/API: network only, never cached
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(cache => cache.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request)));
});
self.addEventListener("periodicsync", e => {
  if (e.tag !== "lilnev-reminders") return;
  e.waitUntil((async () => {
    try {
      const c = await caches.open("lilnev-data");
      const hit = await c.match("reminders.json");
      if (!hit) return;
      const reminders = await hit.json();
      const now = Date.now();
      for (const r of reminders) {
        if (r.at <= now) {
          await self.registration.showNotification("Lil Nev reminder", { body: r.text, tag: "lilnev-" + r.at });
        }
      }
      const left = reminders.filter(r => r.at > now);
      await c.put("reminders.json", new Response(JSON.stringify(left), { headers: { "Content-Type": "application/json" } }));
    } catch {}
  })());
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window" }).then(cs => {
    for (const c of cs) if ("focus" in c) return c.focus();
    return clients.openWindow("./");
  }));
});
