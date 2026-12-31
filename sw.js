// Работа без интернета: сначала сеть, при её отсутствии сохранённая копия
const C = 'raskraska-v3', FONT = 'https://fonts.googleapis.com/css2?family=Nunito:wght@800;900&display=swap';
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(C);
  await c.addAll(['./', 'style.css?v=3', 'pics.js?v=3', 'sound.js?v=3', 'app.js?v=3', 'icon-180.png', 'icon-512.png', 'manifest.webmanifest'].map(u => new Request(u, { cache: 'reload' })));
  try { const r = await fetch(FONT), t = await r.clone().text(); await c.put(FONT, r); await c.addAll([...new Set([...t.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]))]); } catch {}
  self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('raskraska-') && k !== C) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith('http')) return;
  if (e.request.url.startsWith('https://fonts.')) return e.respondWith(caches.match(e.request.url).then(r => r || fetch(e.request)));
  e.respondWith(fetch(e.request).then(async r => { if (r.ok) { const k = r.clone(); (await caches.open(C)).put(e.request, k); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
