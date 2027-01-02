// Lets the game open without a connection, and keeps map tiles you have already seen.
// Code and data: the network first, so updates arrive at once; the saved copy only if the network fails or is very slow.
// Tiles, flags, fonts and the map engine hardly ever change: the saved copy first.
// If one of those does change, raise the numbers in the two names below.
const CORE = 'landfall-core-1', ART = 'landfall-art-1', MOST = 1400;
const files = ['./', 'css/style.css', 'vendor/maplibre-gl.css', 'vendor/maplibre-gl.mjs', 'vendor/maplibre-gl-shared.mjs', 'vendor/maplibre-gl-worker.mjs', 'fonts/signika-latin-wght-normal.woff2', 'fonts/signika-latin-ext-wght-normal.woff2', 'fonts/alegreya-latin-500-italic.woff2', 'vendor/topojson-client.min.js', 'manifest.webmanifest', 'icon.svg',
  ...['app', 'ui', 'quiz', 'mystery', 'atlas', 'logic', 'map', 'terrain', 'planting', 'sound'].map(f => `js/${f}.js`),
  ...['countries', 'countries.topo', 'rivers.topo', 'cities', 'names', 'land', 'dist'].map(f => `data/${f}.json`)];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CORE).then(c => Promise.allSettled(files.map(f => c.add(new Request(f, { cache: 'no-cache' })))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('landfall-') && k !== CORE && k !== ART).map(k => caches.delete(k)))).then(() => self.clients.claim())));

let writes = 0;
async function trim() { const c = await caches.open(ART), keys = await c.keys(), tiles = keys.filter(r => r.url.includes('/tiles/')); for (const r of tiles.slice(0, Math.max(0, tiles.length - MOST))) await c.delete(r); }
async function saved(req) {
  const c = await caches.open(ART), hit = await caches.match(req); if (hit) return hit;
  const res = await fetch(req); if (res.ok && res.status === 200) { const copy = res.clone(); c.put(req, copy).then(() => { if (++writes % 200 === 0) return trim(); }).catch(() => { /* storage full */ }); } return res;
}
async function fresh(req) {
  const c = await caches.open(CORE), key = req.mode === 'navigate' ? './' : req;
  const net = fetch(req.mode === 'navigate' ? req : new Request(req, { cache: 'no-cache' })).then(res => { if (res.ok) c.put(key, res.clone()).catch(() => { /* storage full */ }); return res; });
  const slow = new Promise(r => setTimeout(r, 6000)).then(() => c.match(key)).then(r => r || net);
  return Promise.race([net, slow]).catch(async e => { const r = await c.match(key); if (r) return r; throw e; });
}
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url); if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith(/\/(tiles|flags|fonts|vendor|icons)\//.test(url.pathname) ? saved(e.request) : fresh(e.request));
});
