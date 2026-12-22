// Uygulama dosyalarını ve takım logolarını önbelleğe alır; maç verisi her zaman internetten gelir
// (son veri uygulama tarafından ayrıca saklanır, böylece internet yokken de liste görünür).
const SURUM = 'macgunu-v4';
const LOGO_ONBELLEK = 'macgunu-logolar-v1';
const DOSYALAR = ['./', 'index.html', 'styles.css?v=4', 'app.js?v=4', 'veri.js?v=4', 'ligler.js?v=4', 'espn-ligler.js?v=4', 'ikon.svg', 'ikon-192.png', 'ikon-512.png', 'manifest.webmanifest'];
const LOGO_SUNUCULARI = ['wsrv.nl', 'i0.wp.com', 'a.espncdn.com'];
const LOGO_SINIRI = 600;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(DOSYALAR)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  const tut = [SURUM, LOGO_ONBELLEK];
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => !tut.includes(x)).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});

async function logoGetir(istek) {
  const onbellek = await caches.open(LOGO_ONBELLEK);
  const kayitli = await onbellek.match(istek);
  if (kayitli) return kayitli;                    // logolar değişmez: önce önbellek
  const yanit = await fetch(istek);               // hata olursa sayfa sıradaki kaynağı dener
  if (yanit.ok || yanit.type === 'opaque') {
    await onbellek.put(istek, yanit.clone());
    onbellek.keys().then(k => { if (k.length > LOGO_SINIRI) k.slice(0, k.length - LOGO_SINIRI).forEach(x => onbellek.delete(x)); });
  }
  return yanit;
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (LOGO_SUNUCULARI.includes(url.hostname) && e.request.destination === 'image') {
    e.respondWith(logoGetir(e.request));
    return;
  }
  if (url.origin !== location.origin) return;     // ESPN verisi: doğrudan ağ
  // Uygulama dosyaları: önce ağ (güncellemeler hemen gelsin), olmazsa önbellek
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(r => {   // sunucuya sor; değişmediyse hızlı 304 döner
      if (r.ok) { const kopya = r.clone(); caches.open(SURUM).then(c => c.put(e.request, kopya)); }
      return r;
    }).catch(async () => (await caches.match(e.request, { ignoreSearch: true }))
      || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))
  );
});
