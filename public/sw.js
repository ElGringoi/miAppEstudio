// Service worker de QUESTFLOW: hace que la app se pueda instalar en el celular
// y que abra aunque no haya conexión.
//
// - Páginas: primero la red, así cada deploy nuevo se ve apenas se abre la app.
//   Sin conexión, se usa la última copia guardada.
// - /assets/: los nombres llevan hash (no cambian nunca), así que se sirven del caché.
// - Todo lo demás (Firebase, Google, /api/, fuentes) va directo a la red.

const CACHE = 'questflow-v1';
const MAX_ASSETS = 80;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const nombres = await caches.keys();
    await Promise.all(nombres.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

async function guardar(clave, respuesta) {
  const cache = await caches.open(CACHE);
  await cache.put(clave, respuesta);
  const claves = await cache.keys();
  const assets = claves.filter((r) => new URL(r.url).pathname.startsWith('/assets/'));
  // Borra los más viejos para que el caché no crezca con cada deploy.
  for (const viejo of assets.slice(0, Math.max(0, assets.length - MAX_ASSETS))) await cache.delete(viejo);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) event.waitUntil(guardar('/', res.clone()));
        return res;
      } catch {
        return (await caches.match('/')) ?? Response.error();
      }
    })());
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) event.waitUntil(guardar(req, res.clone()));
      return res;
    })());
  }
});
