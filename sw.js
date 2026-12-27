// Lets the photo map open without signal, and keeps map areas you have already looked at.
// Your photos are not stored here; they live in the app's own database on the phone.
const SHELL = 'shell-v2', MAPS = 'maps-v1', MAX_MAPS = 1500;
const FILES = ['./', './icon.png',
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js',
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css',
  'https://unpkg.com/@supabase/supabase-js@2.120.0/dist/umd/supabase.js',
  'https://unpkg.com/exifr@7.1.3/dist/full.umd.js'];
const MAP_HOSTS = ['tiles.openfreemap.org', 's3.amazonaws.com', 'tiles.maps.eox.at', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== MAPS).map(k => caches.delete(k)))).then(() => self.clients.claim())));

const save = async (name, req, res) => { if (res.ok) { const copy = res.clone(); try { await (await caches.open(name)).put(req, copy); } catch {} } return res; };
let puts = 0;
const trim = async () => { const c = await caches.open(MAPS), ks = await c.keys(); await Promise.all(ks.slice(0, Math.max(0, ks.length - MAX_MAPS)).map(k => c.delete(k))); };

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') {                       // newest page when online, saved page when not
    e.respondWith(fetch(r).then(res => save(SHELL, './', res)).catch(() => caches.match('./')));
  } else if (FILES.includes(r.url) || u.origin === location.origin) {
    e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => save(SHELL, r, res))));
  } else if (MAP_HOSTS.includes(u.hostname)) {
    e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => { if (++puts % 100 === 0) e.waitUntil(trim()); return save(MAPS, r, res); })));
  }
});
