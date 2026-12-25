// Gol nöbetçisi: pencere kapalıyken (uygulama tepside) favori takımların maçlarını izler, gol olunca bildirir.
// Veri: Maçkolik'in günlük canlı sonuç listesi (tek istek, takım kimlikleri ve canlı skor içerir).
// Aynı kurallar Android'de mobil/android-ek/java/GolCekirdek.java içinde uygulanır.
'use strict';

const MACKOLIK = 'https://www.mackolik.com/perform/p0/ajax/components/competition/livescores/json?sports%5B%5D=Soccer&matchDate=';
const SANIYE = 1000, DAKIKA = 60 * SANIYE;
const CANLI_ARALIK = 45 * SANIYE;          // favori maç sürerken
const HATA_ARALIK = 2 * DAKIKA;            // veri alınamazsa
const BOS_ARALIK = 30 * DAKIKA;            // yakında favori maç yoksa

const TAKMA_ADLAR = { turkey: 'turkiye' };
function adNormalize(ad = '') {
  const s = String(ad).toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  return TAKMA_ADLAR[s] || s;
}
// "Galatasaray" favorisi "Galatasaray SK" ile eşleşir ama gençlik, kadın ve B takımlarıyla eşleşmez
const ALT_TAKIM = /(^| )(u ?\d{2}|kadin|kadinlar|women|woman|w|ii|b|reserves?|youth|genc|altyapi|akademi)( |$)/;
const adEslesir = (ad, favoriler) => {
  const t = adNormalize(ad);
  return !!t && favoriler.some(n => {
    if (!n) return false;
    if (t === n) return true;
    const kalan = t.startsWith(n + ' ') ? t.slice(n.length + 1) : n.startsWith(t + ' ') ? n.slice(t.length + 1) : null;
    return kalan != null && !ALT_TAKIM.test(kalan);
  });
};

/** Türkiye saatine göre gün (YYYY-MM-DD); Maçkolik listeleri TSİ gününe göredir. */
function tsiGun(ms, gunEkle = 0) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(ms + gunEkle * 86_400_000));
}
const tsiSaat = ms => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hourCycle: 'h23' }).format(new Date(ms)));

/** İzlenecek günler: bugün; 04:00'e kadar dünkü (gece yarısını geçen) maçlar, 23:00'ten sonra yarınki (gece yarısı başlayan) maçlar da. */
function izlenecekGunler(simdi) {
  const saat = tsiSaat(simdi);
  return [...(saat < 4 ? [tsiGun(simdi, -1)] : []), tsiGun(simdi), ...(saat >= 23 ? [tsiGun(simdi, 1)] : [])];
}

const sayi = v => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));

/** Maçkolik yanıtından favori maçları çıkarır. ayar: { favoriler: [ad], takimlar: [Maçkolik takım kimliği] } */
function favoriMaclar(veri, ayar) {
  const takimlar = new Set((ayar.takimlar || []).map(String));
  const favoriler = (ayar.favoriler || []).map(adNormalize).filter(Boolean);
  const ligler = veri?.competitions || {};
  const sonuc = [];
  for (const m of Object.values(veri?.matches || {})) {
    const ev = m.homeTeam || {}, dep = m.awayTeam || {};
    const evFav = takimlar.has(String(ev.id)) || adEslesir(ev.name, favoriler);
    const depFav = takimlar.has(String(dep.id)) || adEslesir(dep.name, favoriler);
    if (!evFav && !depFav) continue;
    const lig = ligler[m.competitionId];
    sonuc.push({
      id: String(m.id), ev: ev.name || '?', dep: dep.name || '?', evFav, depFav,
      baslama: Number(m.mstUtc) || 0,
      durum: m.state === 'live' ? 'canli' : m.state === 'post' ? 'bitti' : 'once',
      iptal: /postponed|cancel|abandon|suspend/i.test(m.substate || ''),
      evSkor: sayi(m.score?.home), depSkor: sayi(m.score?.away),
      lig: lig ? [lig.country?.name, lig.name].filter(Boolean).join(' ') : '',
    });
  }
  return sonuc;
}

/**
 * Skor değişimlerinden golleri bulur. onceki: { macId: [ev, dep] }.
 * İlk kez görülen maçta gol bildirilmez (uygulama maç ortasında açıldıysa eski goller yeniden bildirilmesin);
 * başlamadan önce görülen maç 0-0 kabul edilir, böylece ilk gol de kaçmaz.
 */
function golleriBul(maclar, onceki) {
  const yeni = {}, goller = [];
  for (const m of maclar) {
    if (m.durum === 'once') { yeni[m.id] = onceki[m.id] || [0, 0]; continue; }
    if (m.evSkor == null || m.depSkor == null) { if (onceki[m.id]) yeni[m.id] = onceki[m.id]; continue; }
    const simdi = [m.evSkor, m.depSkor];
    yeni[m.id] = simdi;
    const eski = onceki[m.id];
    if (!eski) continue;
    const evArtti = simdi[0] > eski[0], depArtti = simdi[1] > eski[1];
    if (!evArtti && !depArtti) continue;
    const atan = evArtti && depArtti ? null : evArtti ? m.ev : m.dep;
    goller.push({
      mac: m,
      baslik: atan ? `⚽ GOL! ${atan}` : '⚽ GOL!',
      govde: `${m.ev} ${simdi[0]}-${simdi[1]} ${m.dep}${m.lig ? ' · ' + m.lig : ''}`,
    });
  }
  return { goller, skorlar: yeni };
}

/** Bir sonraki kontrol ne zaman? Favori maç sürüyorsa ya da 10 dk içinde başlıyorsa sık, değilse maç saatine göre. */
function sonrakiAralik(maclar, simdi) {
  let enYakin = Infinity;
  for (const m of maclar) {
    if (m.iptal || m.durum === 'bitti') continue;
    if (m.durum === 'canli') return CANLI_ARALIK;
    const kalan = m.baslama - simdi;
    if (kalan <= 10 * DAKIKA && kalan > -60 * DAKIKA) return CANLI_ARALIK;   // başlamak üzere ya da gecikmeli başlıyor
    if (kalan > 0) enYakin = Math.min(enYakin, kalan - 5 * DAKIKA);
  }
  return Math.max(DAKIKA, Math.min(BOS_ARALIK, enYakin));
}

class GolNobetcisi {
  /** @param {{ getir: (url: string) => Promise<any>, bildir: (gol: object) => void, kaydet?: (skorlar: object) => void, gunluk?: (s: string) => void, simdi?: () => number, skorlar?: object }} o */
  constructor(o) {
    this.o = o;
    this.ayar = { acik: false, favoriler: [], takimlar: [] };
    this.skorlar = o.skorlar || {};
    this.zamanlayici = null;
    this.sonMaclar = [];
  }
  simdi() { return this.o.simdi ? this.o.simdi() : Date.now(); }
  ayarla(ayar) {
    this.ayar = { acik: !!ayar.acik, favoriler: ayar.favoriler || [], takimlar: ayar.takimlar || [] };
    clearTimeout(this.zamanlayici);
    this.zamanlayici = null;
    if (this.ayar.acik && (this.ayar.favoriler.length || this.ayar.takimlar.length)) this.zamanla(1000);
  }
  durdur() { clearTimeout(this.zamanlayici); this.zamanlayici = null; }
  zamanla(ms) {
    clearTimeout(this.zamanlayici);
    this.zamanlayici = setTimeout(() => this.tur().catch(() => {}), ms);
    this.zamanlayici.unref?.();
  }
  /** Bir kontrol turu: favori maçları çek, golleri bildir, sonraki turu planla. Dönen değer: sonraki aralık (ms). */
  async tur() {
    if (!this.ayar.acik) return null;
    const simdi = this.simdi();
    let aralik;
    try {
      const maclar = [];
      for (const gun of izlenecekGunler(simdi)) {
        const yanit = await this.o.getir(MACKOLIK + gun);
        if (yanit?.status !== 'success') throw new Error('Maçkolik yanıtı geçersiz');
        maclar.push(...favoriMaclar(yanit.data, this.ayar));
      }
      const { goller, skorlar } = golleriBul(maclar, this.skorlar);
      this.skorlar = skorlar;
      this.sonMaclar = maclar;
      this.o.kaydet?.(skorlar);
      for (const g of goller) this.o.bildir(g);
      aralik = sonrakiAralik(maclar, simdi);
      this.o.gunluk?.(`NOBETCI ${maclar.length} favori maç, ${goller.length} gol, sonraki tur ${Math.round(aralik / 1000)} sn`);
    } catch (h) {
      aralik = HATA_ARALIK;
      this.o.gunluk?.(`NOBETCI HATA ${h?.message || h}`);
    }
    if (this.ayar.acik) this.zamanla(aralik);
    return aralik;
  }
}

module.exports = { adEslesir, GolNobetcisi, favoriMaclar, golleriBul, sonrakiAralik, izlenecekGunler, tsiGun, adNormalize, MACKOLIK, CANLI_ARALIK, HATA_ARALIK, BOS_ARALIK };
