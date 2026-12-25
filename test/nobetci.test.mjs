import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { adEslesir, GolNobetcisi, favoriMaclar, golleriBul, sonrakiAralik, izlenecekGunler, CANLI_ARALIK, HATA_ARALIK, BOS_ARALIK } = require('../masaustu/nobetci.cjs');

const DK = 60_000;
const T0 = Date.parse('2026-12-26T17:00:00Z');   // 20:00 TSİ
const mac = (id, ev, dep, ek = {}) => ({
  id, competitionId: 'sl', mstUtc: T0, homeTeam: { id: ev.id, name: ev.ad }, awayTeam: { id: dep.id, name: dep.ad },
  state: 'pre', substate: 'none', score: { home: '', away: '' }, ...ek,
});
const GS = { id: 'gs1', ad: 'Galatasaray' }, FB = { id: 'fb1', ad: 'Fenerbahçe' }, BJK = { id: 'bjk1', ad: 'Beşiktaş' }, TS = { id: 'ts1', ad: 'Trabzonspor' };
const veri = (...maclar) => ({ competitions: { sl: { name: 'Süper Lig', country: { name: 'Türkiye' } } }, matches: Object.fromEntries(maclar.map(m => [m.id, m])) });

test('favori maçlar takım kimliğiyle ya da adıyla bulunur', () => {
  const v = veri(mac('1', GS, FB), mac('2', BJK, TS));
  assert.deepEqual(favoriMaclar(v, { takimlar: ['fb1'] }).map(m => m.id), ['1']);
  assert.deepEqual(favoriMaclar(v, { favoriler: ['Besiktas'] }).map(m => m.id), ['2']);   // aksan ve büyük/küçük harf farkı
  assert.deepEqual(favoriMaclar(v, { favoriler: ['Trabzon'] }).map(m => m.id), []);       // yarım ad eşleşmez
  const [m] = favoriMaclar(v, { favoriler: ['Galatasaray SK'] });
  assert.equal(m.lig, 'Türkiye Süper Lig');
  assert.equal(m.evFav, true);
});

test('gol bulma: önceden görülen maçta skor artınca bildirir, ilk görülen maçtaki eski golleri bildirmez', () => {
  const once = favoriMaclar(veri(mac('1', GS, FB)), { takimlar: ['gs1'] });
  let r = golleriBul(once, {});
  assert.deepEqual(r.skorlar, { 1: [0, 0] });
  const canli = favoriMaclar(veri(mac('1', GS, FB, { state: 'live', score: { home: '1', away: '0' } })), { takimlar: ['gs1'] });
  r = golleriBul(canli, r.skorlar);
  assert.equal(r.goller.length, 1);
  assert.equal(r.goller[0].baslik, '⚽ GOL! Galatasaray');
  assert.equal(r.goller[0].govde, 'Galatasaray 1-0 Fenerbahçe · Türkiye Süper Lig');
  // aynı skor tekrar bildirilmez; rakip golü de bildirilir (favorinin maçı)
  assert.equal(golleriBul(canli, r.skorlar).goller.length, 0);
  const esitlik = favoriMaclar(veri(mac('1', GS, FB, { state: 'live', score: { home: '1', away: '1' } })), { takimlar: ['gs1'] });
  assert.equal(golleriBul(esitlik, r.skorlar).goller[0].baslik, '⚽ GOL! Fenerbahçe');
  // maç ortasında ilk kez görülen maç: sessizce kaydedilir
  r = golleriBul(canli, {});
  assert.equal(r.goller.length, 0);
  assert.deepEqual(r.skorlar, { 1: [1, 0] });
  // iptal edilen gol (skor düşer): bildirim yok
  const iptal = favoriMaclar(veri(mac('1', GS, FB, { state: 'live', score: { home: '0', away: '0' } })), { takimlar: ['gs1'] });
  assert.equal(golleriBul(iptal, { 1: [1, 0] }).goller.length, 0);
  // iki tur arasında maç bittiyse son dakika golü yine bildirilir
  const bitti = favoriMaclar(veri(mac('1', GS, FB, { state: 'post', score: { home: '2', away: '0' } })), { takimlar: ['gs1'] });
  assert.equal(golleriBul(bitti, { 1: [1, 0] }).goller.length, 1);
});

test('kontrol aralığı: maç sürerken 45 sn, maç yaklaşırken maç saatine göre, maç yoksa 30 dk', () => {
  const m = (durum, baslama, ek = {}) => ({ durum, baslama, iptal: false, ...ek });
  assert.equal(sonrakiAralik([m('canli', T0)], T0 + 30 * DK), CANLI_ARALIK);
  assert.equal(sonrakiAralik([m('once', T0)], T0 - 5 * DK), CANLI_ARALIK);
  assert.equal(sonrakiAralik([m('once', T0)], T0 + 20 * DK), CANLI_ARALIK);                 // gecikmeli başlama
  assert.equal(sonrakiAralik([m('once', T0)], T0 - 20 * DK), 15 * DK);                      // başlamadan 5 dk önce uyan
  assert.equal(sonrakiAralik([m('once', T0)], T0 - 5 * 60 * DK), BOS_ARALIK);
  assert.equal(sonrakiAralik([m('bitti', T0)], T0 + 120 * DK), BOS_ARALIK);
  assert.equal(sonrakiAralik([m('once', T0, { iptal: true })], T0), BOS_ARALIK);
  assert.equal(sonrakiAralik([], T0), BOS_ARALIK);
});

test('gece yarısını geçen maçlar için dünkü liste de izlenir', () => {
  assert.deepEqual(izlenecekGunler(Date.parse('2026-12-26T22:30:00Z')), ['2026-12-26', '2026-12-27']);  // 01:30 TSİ
  assert.deepEqual(izlenecekGunler(Date.parse('2026-12-26T09:00:00Z')), ['2026-12-26']);
  assert.deepEqual(izlenecekGunler(Date.parse('2026-12-26T20:30:00Z')), ['2026-12-26', '2026-12-27']);  // 23:30 TSİ
});

test('nöbetçi turu: veriyi çeker, golü bildirir, skoru kaydeder; hata olursa 2 dk sonra yeniden dener', async () => {
  let yanit = veri(mac('1', GS, FB));
  const bildirimler = [], kayitlar = [], istekler = [];
  const n = new GolNobetcisi({
    getir: async url => { istekler.push(url); return { status: 'success', data: yanit }; },
    bildir: g => bildirimler.push(g), kaydet: s => kayitlar.push(s), simdi: () => T0 - 2 * DK,
  });
  n.ayarla({ acik: true, favoriler: ['Galatasaray'], takimlar: [] });
  assert.equal(await n.tur(), CANLI_ARALIK);
  assert.match(istekler[0], /matchDate=2026-12-26$/);
  yanit = veri(mac('1', GS, FB, { state: 'live', score: { home: '0', away: '1' } }));
  await n.tur();
  assert.equal(bildirimler.length, 1);
  assert.equal(bildirimler[0].baslik, '⚽ GOL! Fenerbahçe');
  assert.deepEqual(kayitlar.at(-1), { 1: [0, 1] });
  n.o.getir = async () => { throw new Error('ağ yok'); };
  assert.equal(await n.tur(), HATA_ARALIK);
  n.ayarla({ acik: false });
  assert.equal(await n.tur(), null);
  n.durdur();
});

test('ad eşleşmesi: kulüp ekleri eşleşir, gençlik, kadın ve B takımları eşleşmez', () => {
  assert.ok(adEslesir('Galatasaray SK', ['galatasaray']));
  assert.ok(adEslesir('Fenerbahçe', ['fenerbahce']));
  assert.ok(adEslesir('Turkey', ['turkiye']));
  assert.ok(!adEslesir('Galatasaray U19', ['galatasaray']));
  assert.ok(!adEslesir('Fenerbahçe Kadın', ['fenerbahce']));
  assert.ok(!adEslesir('Beşiktaş II', ['besiktas']));
  assert.ok(adEslesir('Galatasaray U19', ['galatasaray u19']));   // gençlik takımı favoriyse eşleşir
});
