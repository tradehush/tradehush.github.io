// Offline cache. The page and settings are network-first so updates arrive at once;
// history data, the OCR engine and icons are cache-first. Supabase and Telegram are never cached.
const V = "sb-hush-tour-v47";
const SHELL = ["./", "en", "boot.js?v=32", "winter.v1.css?v=2", "winter.v1.js?v=2", "winter-tree.v1.css", "winter-tree.v1.js?v=2", "winter-room.v1.css?v=2", "winter-room.v1.js?v=2", "journal-update.js?v=47", "journal-review.css?v=15", "hush.webp", "hush-3d.v1.js?v=8", "hush-life.v4.js", "hush-life.css?v=1", "hush-intent.js?v=1", "hush-code-policy.v1.js", "hush-ai.v25.js?v=3", "hush-tour.v1.js", "hush-tour.v1.css", "hush-model.v2.js", "hush-ai.css?v=3", "hush-outfits.v1.css", "mobile.v3.css", "motion.v1.css", "motion.v2.js", "menus.v1.css", "menus.v1.js", "personal.v1.css", "personal.v1.js", "hush-drag.v1.css", "hush-drag.v1.js?v=2", "side-nav.v1.css", "side-nav.v1.js", "scene-review.v1.webp", "scene-plan.v1.webp", "config.js", "manifest.webmanifest", "app.1b45172c5f.bin", "shell.585dc0c529.js", "app-en.264961268a.bin", "shell-en.6fa40c0143.js", "lib/supabase.js", "lib/fonts/inter.css", "icons/icon-192.png", "icons/icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("sb-") && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.includes("/music/") || url.pathname.endsWith("/tour/intro.v1.mp4")) return; // audio comes in ranges (206) — the browser handles it, not the cache
  const longLived = /\/(data|vendor|icons|lib)\//.test(url.pathname) || /\/(app|shell)(-en)?\.[0-9a-f]{10}\.(js|bin)$/.test(url.pathname);
  if (longLived) {
    e.respondWith(caches.open(V).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && !res.redirected) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  e.respondWith(fetch(req).then(res => {
    if (res.ok && !res.redirected) caches.open(V).then(c => c.put(req, res.clone()));
    return res;
  }).catch(() => caches.match(req).then(r => r || (req.mode === "navigate" ? caches.match("./").then(page => page || Response.error()) : Response.error()))));
});
