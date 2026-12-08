/* Fitness MV · service worker (v8.32)
   v8.32 · SIN RED NO SE INTENTA NADA (iOS muestra «Desactiva el modo avión…» ante cualquier pedido fallido): online() = navigator.onLine del SW
   y el aviso {t:'net'} de la app; sin red, la revisión del HTML, los pedidos de media sin caché y el precargado se saltan sin tocar la red.
   v8.32 · PRECARGA del reposo de Hoy ({t:'warm'} de la app, solo con red, uno tras otro): resp2, resp_b, giro, giro_r, resp1 y las fijas ×2,
   para que la 1.ª visita con red ya deje la figura en movimiento sin conexión.
   Para que la app abra sin wifi (iPhone, ícono de inicio) y cargue rápido con datos móviles.
   · fitness-mv.html y fitness-mv-v8.html → stale-while-revalidate: abre al instante desde la caché y revisa en segundo plano (ETag → 304 si no cambió).
   · manifest e íconos → cache-first (precacheados al instalar).
   · fitness/v8/* (videos e imágenes ×2 del avatar) → cache-first. Si no está en caché: el 1.er pedido sale de la red en un tramo acotado
     (arranca al instante) y el archivo se baja una vez completo; el resto espera esa descarga (ver miss()); ya en caché, Range → 206 desde la caché.
   · Respuestas que no son ok (404, 500…) se devuelven tal cual y nunca se guardan.
   · Todo lo de otro origen (Supabase) y todo lo que no es GET pasa directo a la red: nunca se guarda.
   · Versión nueva: se instala y ESPERA; la app muestra «Nueva versión · Actualizar» y al tocarlo manda {t:'skip'} → skipWaiting → recarga.
   Cachés versionadas: al activar se borran las «fmv-*» viejas. MEDIA sube de número solo si cambian los archivos de fitness/v8. */
const VERSION = 'v8.32';
const SHELL = 'fmv-shell-' + VERSION;
const MEDIA = 'fmv-media-1';
const BASE = new URL('./', self.location).href;
const PRECACHE = ['fitness-mv.html', 'fitness-mv.webmanifest',
  'fitness/iconos/app/icon-192.png', 'fitness/iconos/app/icon-512.png', 'fitness/iconos/app/maskable-512.png'];
const PAGE_RE = /^fitness-mv(-v8)?\.html$/;
const rel = u => (u.startsWith(BASE) ? u.slice(BASE.length) : null);
const clean = u => u.split('#')[0].split('?')[0];
const WARM = ['resp2.mp4', 'resp_b.mp4', 'giro.mp4', 'giro_r.mp4', 'resp1.mp4', 'av_f2x.webp', 'av_b2x.webp'].map(f => BASE + 'fitness/v8/' + f);
let netOff = false;   // aviso de la app (eventos online/offline de la página)
const online = () => !netOff && self.navigator.onLine !== false;
const NONET = () => new Response(null, { status: 503, statusText: 'offline' });   // sin red y sin caché: se contesta sin intentar la red
const okBasic = res => res && res.ok && res.status === 200 && res.type === 'basic';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(PRECACHE.map(p => new Request(BASE + p, { cache: 'no-cache' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('fmv-') && k !== SHELL && k !== MEDIA).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.t === 'skip') { self.skipWaiting(); return; }   // «Actualizar» en la app
  if (d.t === 'net') { netOff = d.on === false; return; }
  if (d.t === 'warm') { if (online()) e.waitUntil(warm()); return; }
  if (d.t !== 'page' || typeof d.u !== 'string') return;  // la página avisa su URL (p. ej. la vista previa) para tenerla sin conexión
  const k = clean(d.u), r = rel(k); if (!r || !PAGE_RE.test(r)) return;
  e.waitUntil(caches.open(SHELL).then(c => c.match(k).then(hit => hit || (online() ? fetch(k).then(res => { if (okBasic(res)) return c.put(k, res); }) : null))).catch(() => {}));
});

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const k = clean(req.url), r = rel(k); if (r === null) return;   // otro origen (Supabase) o fuera de la app: directo a la red
  if (PAGE_RE.test(r)) return e.respondWith(page(e, k));
  if (r === 'fitness-mv.webmanifest' || r.startsWith('fitness/iconos/app/')) return e.respondWith(shell(k));
  if (r.startsWith('fitness/v8/') && !r.startsWith('fitness/v8/src/')) return e.respondWith(media(e, k));
});

/* página sin conexión (solo si la app nunca se abrió con internet): estilo de la app, «Reintentar» y recarga sola al volver la señal */
const OFFLINE = '<!DOCTYPE html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
  '<meta name="theme-color" content="#06080b"><title>Fitness MV</title><style>html,body{margin:0;height:100%;background:#06080b;color:#e8ecf1;' +
  "font-family:'Inter',system-ui,-apple-system,'SF Pro Text','Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}" +
  'main{min-height:100%;display:flex;flex-direction:column;justify-content:center;gap:14px;padding:32px 28px;box-sizing:border-box}' +
  'h1{margin:0;font-weight:300;font-size:30px;letter-spacing:-.01em}p{margin:0;color:#9aa3ad;font-size:15px;line-height:1.45}' +
  'button{align-self:flex-start;margin-top:8px;height:40px;padding:0 20px;border-radius:20px;border:1px solid rgba(255,255,255,.18);color:#e8ecf1;font:600 14px inherit;font-family:inherit;' +
  'background:linear-gradient(180deg,rgba(255,255,255,.14),rgba(255,255,255,.04));box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 12px 30px -14px rgba(0,0,0,.8)}</style></head>' +
  '<body><main><h1>Sin conexión</h1><p>Abre Fitness MV una vez con internet y después funciona sin wifi.</p>' +
  '<button id="re" type="button">Reintentar</button></main><script>document.getElementById("re").onclick=function(){location.reload()};' +
  'addEventListener("online",function(){location.reload()});</script></body></html>';

/* HTML: stale-while-revalidate */
function page(e, k) {
  return caches.open(SHELL).then(c => c.match(k).then(hit => {
    const off = () => new Response(OFFLINE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    const net = () => fetch(k, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
      if (okBasic(res)) {
        const et = res.headers.get('etag'), lm = res.headers.get('last-modified');
        const same = hit && ((et && hit.headers.get('etag') === et) || (!et && lm && hit.headers.get('last-modified') === lm));
        if (!same) { const cp = res.clone(); e.waitUntil(c.put(k, cp).catch(() => {})); }
      }
      return res;   // no ok (404…): tal cual, sin guardar
    });
    if (hit) {   // v8.32: la revisión espera 1.5 s (llega el aviso de red de la app) y sin red no se hace
      e.waitUntil(new Promise(r => setTimeout(r, 1500)).then(() => online() ? net().catch(() => {}) : null)); return hit; }
    if (!online()) return off();
    return net().catch(off);
  }));
}

/* manifest e íconos: cache-first */
function shell(k) {
  return caches.open(SHELL).then(c => c.match(k).then(hit => hit || (!online() ? NONET() : fetch(k).then(res => { if (okBasic(res)) c.put(k, res.clone()).catch(() => {}); return res; }))));
}

/* videos e imágenes del avatar */
const inflight = new Map();
function full(k) {   // descarga completa en segundo plano → caché (solo 200 ok)
  if (inflight.has(k)) return inflight.get(k);
  const p = fetch(k, { credentials: 'same-origin', cache: 'no-store' }).then(res => {
    if (!okBasic(res)) return null;
    const type = res.headers.get('content-type') || TYPES[(k.split('.').pop() || '').toLowerCase()] || '';
    return res.blob().then(b => caches.open(MEDIA).then(c => c.put(k, new Response(b, { headers: { 'Content-Type': type, 'Content-Length': String(b.size) } }))).then(() => cached(k)));
  }).catch(() => null);
  const q = p.finally(() => inflight.delete(k)); inflight.set(k, q); return q;
}
/* no está en caché (v8.30): arranca de inmediato y se baja UNA vez completo.
   · El 1.er pedido arranca la descarga completa (full) y se contesta desde la red con un tramo ACOTADO (≤ 1 MB, 206): el video arranca al
     instante y la respuesta termina sola (una descarga abierta del video deja en fila las actualizaciones del SW en Chrome, hasta ~60 s).
   · Mientras la descarga completa sigue, los demás pedidos (Safari: tras la sonda «bytes=0-1», «bytes=0-…») la esperan y salen de la caché:
     sin volver a la red (antes Safari podía bajar casi el doble la primera vez).
   · Sin Range (imágenes ×2): espera la descarga completa. Respuestas no ok: tal cual, sin guardar. */
const CH = 1 << 20, CHUNKED = new Set();   // v8.31: archivos que ya gastaron su tramo de red (máx. 1 por descarga completa)
/* cache:'no-store' en los tramos y en la descarga completa: la caché HTTP del navegador hace esperar a un pedido mientras otro baja la misma
   URL (Chrome: la sonda quedaba atada a la descarga completa); el SW ya guarda el archivo en su propia caché */
const chunk = (k, a, z) => fetch(k, { headers: { Range: 'bytes=' + a + '-' + z }, credentials: 'same-origin', cache: 'no-store' });
function miss(e, k) {
  const req = e.request, range = (req.headers.get('range') || '').trim();
  const later = () => inflight.get(k).then(() => caches.open(MEDIA)).then(c => c.match(k)).then(hit => hit ? fromCache(req, hit) : fetch(req));
  const m = /^bytes=(\d+)-(\d*)$/.exec(range);
  const span = m ? [+m[1], m[2] !== '' ? Math.min(+m[2], +m[1] + CH - 1) : +m[1] + CH - 1] : null;
  const big = span && span[1] - span[0] + 1 > 1024;   // la sonda «bytes=0-1» de Safari no cuenta como tramo
  if (inflight.has(k)) {
    /* v8.31 · Safari: tras la sonda llega «bytes=0-» con la descarga completa en curso → tramo de red ≤ 1 MB de inmediato (antes esperaba
       el archivo completo: ~4 s a 1 MB/s). Solo uno por archivo; el resto espera la descarga y sale de la caché. */
    if (span && span[0] === 0 && big && !CHUNKED.has(k)) { CHUNKED.add(k); return chunk(k, span[0], span[1]); }
    return later();
  }
  e.waitUntil(full(k).then(() => CHUNKED.delete(k)));   // deja la descarga en «inflight» desde ya
  if (!range) return later();
  if (!m) return fetch(req);
  if (big) CHUNKED.add(k);
  return chunk(k, span[0], span[1]);
}
/* aviso a la app: un archivo del avatar quedó en caché (la app vuelve a pedir update(): Chrome lo deja en fila mientras el video baja) */
function cached(k) { return self.clients.matchAll({ type: 'window' }).then(cs => cs.forEach(c => { try { c.postMessage({ t: 'cached', u: k }); } catch (x) {} })).catch(() => {}); }
function media(e, k) {
  return caches.open(MEDIA).then(c => c.match(k)).then(hit => hit ? fromCache(e.request, hit) : !online() ? NONET() : miss(e, k));
}
/* precarga del reposo de Hoy: uno tras otro (sin competir con lo que se ve), solo lo que falta, y se detiene si se va la red */
function warm() {
  return caches.open(MEDIA).then(c => WARM.reduce((p, k) => p.then(() => online() ? c.match(k).then(hit => hit ? null : full(k)) : null), Promise.resolve())).catch(() => {});
}
const TYPES = { mp4: 'video/mp4', webp: 'image/webp', png: 'image/png' };
function fromCache(req, hit) {
    return hit.blob().then(b => {
      const type = hit.headers.get('content-type') || TYPES[(req.url.split('?')[0].split('.').pop() || '').toLowerCase()] || 'application/octet-stream', range = req.headers.get('range'), size = b.size;
      if (!range) return new Response(b, { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(size), 'Accept-Ranges': 'bytes' } });
      const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      let a, z;
      if (m && m[1] === '' && m[2] !== '') { a = Math.max(0, size - +m[2]); z = size - 1; }
      else if (m && m[1] !== '') { a = +m[1]; z = m[2] !== '' ? Math.min(+m[2], size - 1) : size - 1; }
      if (!m || a === undefined || a >= size || z < a) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
      return new Response(b.slice(a, z + 1, type), { status: 206, headers: { 'Content-Type': type, 'Content-Length': String(z - a + 1), 'Content-Range': 'bytes ' + a + '-' + z + '/' + size, 'Accept-Ranges': 'bytes' } });
    });
}
