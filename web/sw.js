// Uygulama dosyalarını önbelleğe alır; maç verisi her zaman internetten gelir.
const SURUM = 'macgunu-v1';
const DOSYALAR = ['./', 'index.html', 'styles.css', 'app.js', 'veri.js', 'ligler.js', 'ikon.svg', 'ikon-192.png', 'manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(DOSYALAR)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== SURUM).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // ESPN ve logolar: doğrudan ağ
  // Önce ağ, olmazsa önbellek (güncellemeler hemen gelsin)
  e.respondWith(
    fetch(e.request).then(r => {
      const kopya = r.clone();
      caches.open(SURUM).then(c => c.put(e.request, kopya));
      return r;
    }).catch(() => caches.match(e.request))
  );
});
