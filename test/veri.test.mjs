// Veri katmanı testleri:  npm test        (canlı ESPN kontrolü için: npm run test:canli)
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { maclariGetir, trGun, gunEkle, ligeGoreGrupla, favoriMi, logoKaynaklari, hataNedeni } from '../web/veri.js';

// ---- Sahte ESPN yanıtı ----
const olay = (id, lig, tarih, durum, ev, dep, ekstra = {}) => ({
  id: String(id), uid: `s:600~l:${lig}~e:${id}`, date: tarih,
  status: { displayClock: durum.saat || "0'", type: { name: durum.ad, state: durum.state } },
  competitions: [{
    competitors: [
      { homeAway: 'home', score: ev[1], team: { id: ev[0] + 'id', displayName: ev[0], shortDisplayName: ev[0].slice(0, 3) } },
      { homeAway: 'away', score: dep[1], team: { id: dep[0] + 'id', displayName: dep[0], shortDisplayName: dep[0].slice(0, 3) } },
    ],
    details: ekstra.details || [],
  }],
});
const ONCE = { ad: 'STATUS_SCHEDULED', state: 'pre' };
const CANLI = (saat) => ({ ad: 'STATUS_FIRST_HALF', state: 'in', saat });
const DEVRE = { ad: 'STATUS_HALFTIME', state: 'in' };
const BITTI = { ad: 'STATUS_FULL_TIME', state: 'post' };
const ERTELENDI = { ad: 'STATUS_POSTPONED', state: 'post' };

let yanitlar, istekler, gercekFetch;
beforeEach(() => {
  gercekFetch = globalThis.fetch;
  istekler = [];
  globalThis.fetch = async (url) => {
    istekler.push(url);
    const gun = new URL(url).searchParams.get('dates');
    return { ok: true, json: async () => ({ events: yanitlar[gun] || [] }) };
  };
});
afterEach(() => { globalThis.fetch = gercekFetch; });

test('tarih yardımcıları Türkiye saatine göre çalışır', () => {
  assert.equal(trGun(new Date('2026-12-22T20:59:00Z')), '2026-12-22');
  assert.equal(trGun(new Date('2026-12-22T21:00:00Z')), '2026-12-23'); // TR gece yarısı = 21:00Z
  assert.equal(gunEkle('2026-12-31', 1), '2027-01-01');
  assert.equal(gunEkle('2027-03-01', -1), '2027-02-28');
});

test('maçlar doğru dönüştürülür: saat, kanal, durum, skor', async () => {
  yanitlar = {
    '20261222': [
      olay(1, 8103, '2026-12-22T20:00Z', ONCE, ['Internazionale', ''], ['Lazio', '']),
      olay(2, 3946, '2026-12-22T17:00Z', CANLI("34'"), ['Galatasaray', '1'], ['Fenerbahçe', '0']),
      olay(3, 700, '2026-12-22T15:00Z', DEVRE, ['Arsenal', '2'], ['Chelsea', '2']),
      olay(4, 740, '2026-12-22T12:00Z', BITTI, ['Real Madrid', '3'], ['Barcelona', '1']),
      olay(5, 730, '2026-12-22T14:00Z', ERTELENDI, ['Milan', ''], ['Roma', '']),
    ],
  };
  const m = await maclariGetir(['2026-12-22']);
  assert.equal(m.length, 5);
  const bul = id => m.find(x => x.id === String(id));
  assert.equal(bul(1).saat, '23:00');
  assert.equal(bul(1).lig.ad, 'İtalya Süper Kupası');
  assert.equal(bul(1).kanal, 'S Sport Plus');
  assert.equal(bul(1).durum.tip, 'once');
  assert.deepEqual([bul(2).durum.tip, bul(2).durum.etiket, bul(2).ev.skor], ['canli', "34'", '1']);
  assert.equal(bul(2).kanal, 'beIN Sports');
  assert.deepEqual([bul(3).durum.tip, bul(3).durum.etiket], ['canli', 'İY']);
  assert.deepEqual([bul(4).durum.tip, bul(4).durum.etiket], ['bitti', 'MS']);
  assert.deepEqual([bul(5).durum.tip, bul(5).durum.etiket], ['iptal', 'Ertelendi']);
  // Saate göre sıralı
  assert.deepEqual(m.map(x => x.id), ['4', '5', '3', '2', '1']);
});

test('ESPN gün sınırı: önceki günün dosyası da çekilir, tekrar eden maçlar birleşir', async () => {
  const geceMaci = olay(10, 700, '2026-12-22T22:30Z', ONCE, ['A', ''], ['B', '']); // TR 23 Aralık 01:30
  yanitlar = { '20261222': [geceMaci], '20261223': [geceMaci] };
  await maclariGetir(['2026-12-23']);
  assert.ok(istekler.some(u => u.includes('dates=20261222')));
  assert.ok(istekler.some(u => u.includes('dates=20261223')));
  const m = await maclariGetir(['2026-12-23']);
  assert.equal(m.length, 1);
  assert.equal(m[0].gun, '2026-12-23');
  assert.equal(m[0].saat, '01:30');
  // İstenmeyen gün listeye girmez
  assert.equal((await maclariGetir(['2026-12-22'])).length, 0);
});

test('yenilemede skor ve durum güncellenir (canlı maç akışı)', async () => {
  yanitlar = { '20261222': [olay(2, 3946, '2026-12-22T17:00Z', CANLI("10'"), ['Galatasaray', '0'], ['Fenerbahçe', '0'])] };
  const ilk = (await maclariGetir(['2026-12-22']))[0];
  yanitlar = { '20261222': [olay(2, 3946, '2026-12-22T17:00Z', CANLI("57'"), ['Galatasaray', '1'], ['Fenerbahçe', '0'], {
    details: [{ scoringPlay: true, clock: { displayValue: "56'" }, team: { id: 'Galatasarayid' }, athletesInvolved: [{ shortName: 'M. Icardi' }] }],
  })] };
  const ikinci = (await maclariGetir(['2026-12-22']))[0];
  assert.equal(ilk.ev.skor, '0');
  assert.equal(ikinci.ev.skor, '1');
  assert.equal(ikinci.durum.etiket, "57'");
  assert.deepEqual(ikinci.olaylar, [{ tur: 'gol', dakika: "56'", taraf: 'ev', oyuncu: 'M. Icardi', penalti: false, kendi: false }]);
  yanitlar = { '20261222': [olay(2, 3946, '2026-12-22T17:00Z', BITTI, ['Galatasaray', '2'], ['Fenerbahçe', '1'])] };
  const son = (await maclariGetir(['2026-12-22']))[0];
  assert.deepEqual([son.durum.tip, son.ev.skor, son.dep.skor], ['bitti', '2', '1']);
});

test('bilinmeyen lig kaybolmaz, "Diğer maçlar" altında kanalsız görünür', async () => {
  yanitlar = { '20261222': [olay(20, 999999, '2026-12-22T10:00Z', ONCE, ['X', ''], ['Y', ''])] };
  const [m] = await maclariGetir(['2026-12-22']);
  assert.equal(m.lig.ad, 'Diğer maçlar');
  assert.equal(m.kanal, null);
});

test('milli maç kanalı yalnızca Türkiye maçlarında gösterilir', async () => {
  yanitlar = { '20261222': [
    olay(30, 2395, '2026-12-22T17:00Z', ONCE, ['Turkey', ''], ['Wales', '']),
    olay(31, 2395, '2026-12-22T19:00Z', ONCE, ['Spain', ''], ['France', '']),
  ] };
  const m = await maclariGetir(['2026-12-22']);
  assert.equal(m.find(x => x.id === '30').kanal, 'ATV / A Spor');
  assert.equal(m.find(x => x.id === '31').kanal, null);
});

test('geçici ağ hatasında yeniden dener, kalıcı hatada hata fırlatır', async () => {
  let deneme = 0;
  globalThis.fetch = async () => {
    deneme++;
    if (deneme < 3) throw new Error('ağ hatası');
    return { ok: true, json: async () => ({ events: [] }) };
  };
  await maclariGetir(['2026-12-22']); // 2 ESPN günü, ilk denemeler hatalı
  assert.ok(deneme >= 3);
  globalThis.fetch = async () => ({ ok: false, status: 503 });
  await assert.rejects(maclariGetir(['2026-12-22']), /HTTP 503/);
});

test('gruplama, favori eşleştirme ve logo aracıları', async () => {
  yanitlar = { '20261222': [
    olay(40, 700, '2026-12-22T15:00Z', ONCE, ['A', ''], ['B', '']),
    olay(41, 3946, '2026-12-22T16:00Z', ONCE, ['Galatasaray SK', ''], ['C', '']),
  ] };
  const g = ligeGoreGrupla(await maclariGetir(['2026-12-22']));
  assert.equal(g[0].lig.ad, 'Trendyol Süper Lig'); // lig sırası, saatten önce gelir
  assert.ok(favoriMi('Galatasaray SK', ['Galatasaray']));
  assert.ok(favoriMi('Turkey', ['Türkiye']));
  assert.ok(!favoriMi('Galatasaray', ['Gala']));
  const k = logoKaynaklari('https://a.espncdn.com/i/teamlogos/soccer/500/432.png');
  assert.equal(k.length, 3);
  assert.ok(k[0].startsWith('https://wsrv.nl/'));
});

test('bir günün isteği başarısız olunca diğer günler yine gelir, eksik günler bildirilir', async () => {
  yanitlar = {
    '20261222': [olay(50, 700, '2026-12-22T15:00Z', ONCE, ['A', ''], ['B', ''])],
    '20261224': [olay(51, 700, '2026-12-24T15:00Z', ONCE, ['C', ''], ['D', ''])],
  };
  const sahte = globalThis.fetch;
  globalThis.fetch = async (url, o) => {
    if (url.includes('dates=20261223')) return { ok: false, status: 403 };
    return sahte(url, o);
  };
  const m = await maclariGetir(['2026-12-22', '2026-12-23', '2026-12-24']);
  assert.deepEqual(m.map(x => x.id).sort(), ['50', '51']);
  // ESPN 23 Aralık dosyası TR 23 ve 24 Aralık'ı etkiler
  assert.deepEqual(m.eksikGunler.sort(), ['2026-12-23', '2026-12-24']);
  assert.equal(hataNedeni(m.hata), 'ESPN yanıtı: HTTP 403');
});

test('tüm istekler başarılıysa eksik gün yoktur', async () => {
  yanitlar = { '20261222': [] };
  const m = await maclariGetir(['2026-12-22']);
  assert.deepEqual(m.eksikGunler, []);
  assert.equal(m.hata, null);
});

test('hata nedenleri anlaşılır yazılır', () => {
  assert.equal(hataNedeni(new Error('HTTP 503')), 'ESPN yanıtı: HTTP 503');
  assert.equal(hataNedeni(Object.assign(new Error('x'), { name: 'TimeoutError' })), 'ESPN zaman aşımına uğradı');
  assert.equal(hataNedeni(new TypeError('Failed to fetch')), 'bağlantı kurulamadı');
});

test('Android uygulamasında istekler WebView yerine yerel HTTP ile ve uygulama kimliğiyle yapılır', async () => {
  yanitlar = { '20261222': [olay(60, 700, '2026-12-22T15:00Z', ONCE, ['A', ''], ['B', ''])] };
  const yerel = [];
  globalThis.fetch = async () => { throw new Error('WebView fetch kullanılmamalı'); };
  globalThis.window = {
    Capacitor: {
      isNativePlatform: () => true,
      nativePromise: async (eklenti, yontem, o) => {
        yerel.push({ eklenti, yontem, o });
        const gun = new URL(o.url).searchParams.get('dates');
        return { status: 200, headers: {}, data: { events: yanitlar[gun] || [] } };
      },
    },
  };
  try {
    const m = await maclariGetir(['2026-12-22']);
    assert.deepEqual(m.map(x => x.id), ['60']);
    assert.equal(yerel.length, 2);                         // 21 ve 22 Aralık ESPN dosyaları
    assert.equal(yerel[0].eklenti, 'CapacitorHttp');
    assert.equal(yerel[0].yontem, 'request');
    assert.match(yerel[0].o.headers['User-Agent'], /^MacGunu\//);
    assert.ok(yerel[0].o.connectTimeout > 0 && yerel[0].o.readTimeout > 0);

    // Yerel katman 403 dönerse hata nedeni gösterilir
    window.Capacitor.nativePromise = async () => ({ status: 403, headers: {}, data: '' });
    await assert.rejects(maclariGetir(['2026-12-22']), e => hataNedeni(e) === 'ESPN yanıtı: HTTP 403');

    // Veri metin olarak gelirse de çözülür
    window.Capacitor.nativePromise = async () => ({ status: 200, headers: {}, data: JSON.stringify({ events: yanitlar['20261222'] }) });
    assert.equal((await maclariGetir(['2026-12-22'])).length, 1);
  } finally {
    delete globalThis.window;
  }
});
