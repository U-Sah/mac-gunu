// Gerçek ESPN servisine bağlanıp verinin geldiğini ve yapısının bozulmadığını kontrol eder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maclariGetir, trGun, gunEkle } from '../web/veri.js';

test('ESPN canlı: bu haftanın maçları gelir ve yapısı doğrudur', { timeout: 60_000 }, async () => {
  const bugun = trGun();
  const gunler = [gunEkle(bugun, -1), ...Array.from({ length: 7 }, (_, i) => gunEkle(bugun, i))];
  const maclar = await maclariGetir(gunler);
  console.log(`  ${maclar.length} maç, ${new Set(maclar.map(m => m.lig.ad)).size} lig`);
  assert.ok(maclar.length > 0, 'hiç maç gelmedi');
  for (const m of maclar) {
    assert.ok(gunler.includes(m.gun), 'pencere dışı gün: ' + m.gun);
    assert.match(m.saat, /^\d{2}:\d{2}$/);
    assert.ok(['once', 'canli', 'bitti', 'iptal'].includes(m.durum.tip));
    assert.ok(m.ev.ad && m.dep.ad && m.lig.ad);
  }
  const ids = maclar.map(m => m.id);
  assert.equal(new Set(ids).size, ids.length, 'tekrar eden maç var');
});
