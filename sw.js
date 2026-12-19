/* Cosmic Battle Royale - offline cache (images, sounds, libs). Game online hi chalta hai; ye sirf files ko phone me save rakhta hai. */
const V = 'cosmic-assets-v1';
const CORE = ['loading.jpg','space.jpg','taptonext.jpg','icon-192.png','icon-512.png',
  'backgroundlobby.mp3','click.mp3','jump.mp3','footstep.mp3','reload.mp3','ak47.mp3','ump.mp3','mp40.mp3','p90.mp3','shortgun.mp3','awm.mp3','photon-realtime.js'];
const CDN = ['cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com','cdn.jsdelivr.net','unpkg.com'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(V).then(c => Promise.all(CORE.map(u => c.add(new Request(u, {cache:'reload'})).catch(() => {})))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const same = u.origin === location.origin;
  if (!same && CDN.indexOf(u.hostname) < 0) return;           // firebase / photon / facebook: seedha network
  if (r.mode === 'navigate' || (same && /(\.html?|\/)$/.test(u.pathname))) {   // page: pehle network (update milte rahein), net na ho to cache
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); return res; })
      .catch(() => caches.match(r).then(m => m || caches.match('index.html'))));
    return;
  }
  e.respondWith(assetFetch(r, u));
});
async function assetFetch(r, u) {
  const c = await caches.open(V);
  const range = r.headers.get('range');
  const m = await c.match(r.url);
  if (m) {
    if (!range && /\.(js|json|css)(\?|$)/.test(u.pathname + u.search)) fetch(r).then(res => { if (res && res.ok) c.put(r.url, res.clone()); }).catch(() => {});
    return range ? rangeResp(m, range) : m;
  }
  if (range) {                                                 // audio ka range request: pura file background me cache karo
    fetch(r.url).then(res => { if (res && res.status === 200) c.put(r.url, res); }).catch(() => {});
    return fetch(r);
  }
  const res = await fetch(r);
  if (res && (res.ok || res.type === 'opaque')) c.put(r.url, res.clone());
  return res;
}
async function rangeResp(m, range) {
  const buf = await m.arrayBuffer();
  const mt = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const s = mt[1] ? +mt[1] : 0;
  const en = Math.min(mt[2] ? +mt[2] : buf.byteLength - 1, buf.byteLength - 1);
  return new Response(buf.slice(s, en + 1), { status: 206, statusText: 'Partial Content', headers: {
    'Content-Type': m.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': 'bytes ' + s + '-' + en + '/' + buf.byteLength,
    'Content-Length': String(en - s + 1), 'Accept-Ranges': 'bytes' } });
}
