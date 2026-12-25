import { LIGLER, LIG_GRUPLARI, POPULER_TAKIMLAR, ligBul, ligKaydet, mackolikLigleri } from './ligler.js?v=4';
import {
  maclariGetir, hataNedeni, trGun, gunEkle, gunYazi, ligeGoreGrupla, favoriMi, macFavoriMi, adNormalize, kanalYazi,
  ligKanalOzeti, logoKaynaklari, mackolikKullanilabilir,
} from './veri.js?v=4';

// ---------- Durum ----------
const ANAHTAR = {
  fav: 'macgunu.favoriler', secim: 'macgunu.ligSecimi', eskiGizli: 'macgunu.gizliLigler',
  bildirim: 'macgunu.golBildirimi', onbellek: 'macgunu.sonVeri', favMk: 'macgunu.favoriMkKimlikleri',
};
const oku = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

// Lig açık/kapalı seçimi: { ligId: true|false }. Seçim yapılmamış ligde ligler.js'teki `gizli` geçerli.
const ligSecimi = oku(ANAHTAR.secim, null) ?? Object.fromEntries(oku(ANAHTAR.eskiGizli, []).map(id => [id, false]));

const durum = {
  gorunum: (location.hash.slice(1) || 'bugun'),
  bugun: trGun(),
  seciliGun: trGun(),
  ligFiltre: null,            // null = tüm ligler
  maclar: new Map(),          // id -> maç (dün + 7 gün)
  favoriler: oku(ANAHTAR.fav, []),
  ligSecimi,
  golBildirimi: oku(ANAHTAR.bildirim, false),
  acikDetay: new Set(),
  sonGuncelleme: null,
  hata: null,
  cevrimdisi: false,
  ilkYukleme: true,
  haftaYuklendi: 0,
};
if (!['bugun', 'hafta', 'favoriler', 'ayarlar'].includes(durum.gorunum)) durum.gorunum = 'bugun';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const haftaGunleri = () => [...Array(7)].map((_, i) => gunEkle(durum.bugun, i));
const dun = () => gunEkle(durum.bugun, -1);
const ligAcikMi = id => (id in durum.ligSecimi ? durum.ligSecimi[id] : !ligBul(id)?.gizli);
const acikGruplar = new Set();   // Ayarlar'da açılmış kalabalık lig grupları
const gorunurMu = m => ligAcikMi(m.lig.id);

// ---------- Çevrimdışı için son veriyi sakla ----------
function onbellegeYaz() {
  // Yalnızca görünen liglerin maçları saklanır (Maçkolik'in kapalı ligleri depolamayı doldurmasın)
  const gorunen = [...durum.maclar.values()].filter(gorunurMu);
  const maclar = gorunen.map(({ _gol, ...m }) => ({ ...m, lig: m.lig.id }));
  const mkLigler = [...new Map(gorunen.filter(m => m.lig.mk).map(m => [m.lig.id, m.lig])).values()];
  yaz(ANAHTAR.onbellek, { zaman: durum.sonGuncelleme?.toISOString(), maclar, mkLigler });
}
function onbellektenOku() {
  const k = oku(ANAHTAR.onbellek, null);
  if (!k?.maclar?.length) return;
  for (const l of k.mkLigler || []) ligKaydet(l);
  const pencere = new Set([dun(), ...haftaGunleri()]);
  for (const m of k.maclar) {
    const lig = ligBul(m.lig);
    if (lig && pencere.has(m.gun)) durum.maclar.set(m.id, { ...m, lig });
  }
  if (durum.maclar.size) {
    durum.sonGuncelleme = k.zaman ? new Date(k.zaman) : null;
    durum.ilkYukleme = false;
  }
}
onbellektenOku();

// ---------- Arka plan gol bildirimi: masaüstünde tepsideki nöbetçi, Android'de yerel servis ----------
const ARKA_PLAN = (() => {
  const m = window.macGunuMasaustu;
  if (m) return { tur: 'masaustu', ayarla: a => m.golAyarla(a), deneme: () => m.golDeneme(), izin: async () => true };
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.() && typeof cap.nativePromise === 'function' && (cap.isPluginAvailable ? cap.isPluginAvailable('GolBildirimi') : true)) {
    const cagir = (yontem, a = {}) => cap.nativePromise('GolBildirimi', yontem, a);
    return { tur: 'android', ayarla: a => cagir('ayarla', a), deneme: () => cagir('deneme'), izin: async () => (await cagir('izinIste')).izin === true, pil: () => cagir('pilAyari') };
  }
  return null;
})();
const ALT_TAKIM = /(^| )(u ?\d{2}|kadin|kadinlar|women|woman|w|ii|b|reserves?|youth|genc|altyapi|akademi)( |$)/;
/** Favori takımların Maçkolik kimlikleri (görünen maçlardan öğrenilir, sonraki haftalar için saklanır). */
function favoriTakimKimlikleri() {
  const kayit = oku(ANAHTAR.favMk, {});
  const sonuc = Object.fromEntries(durum.favoriler.map(f => [f, new Set(kayit[f] || [])]));
  for (const m of durum.maclar.values()) {
    if (!gorunurMu(m)) continue;
    for (const t of [m.ev, m.dep]) {
      const id = t.mkId || (String(t.id).startsWith('mk-') ? String(t.id).slice(3) : '');
      if (!id) continue;
      for (const f of durum.favoriler) {
        if (favoriMi(t.ad, [f]) && (!ALT_TAKIM.test(adNormalize(t.ad)) || ALT_TAKIM.test(adNormalize(f)))) sonuc[f].add(id);
      }
    }
  }
  const yeni = Object.fromEntries(Object.entries(sonuc).map(([f, k]) => [f, [...k].slice(-5)]));
  yaz(ANAHTAR.favMk, yeni);
  return [...new Set(Object.values(yeni).flat())];
}
let sonArkaPlanAyari = '';
function arkaPlanGuncelle() {
  if (!ARKA_PLAN) return;
  const ayar = { acik: durum.golBildirimi && durum.favoriler.length > 0, favoriler: durum.favoriler.map(adNormalize), takimlar: favoriTakimKimlikleri() };
  const metin = JSON.stringify(ayar);
  if (metin === sonArkaPlanAyari) return;
  sonArkaPlanAyari = metin;
  Promise.resolve().then(() => ARKA_PLAN.ayarla(ayar)).catch(h => { sonArkaPlanAyari = ''; console.warn('Arka plan gol bildirimi ayarlanamadı:', h?.message || h); });
}
arkaPlanGuncelle();
if (mackolikKullanilabilir()) { const k = document.getElementById('kaynaklar'); if (k) k.textContent = 'ESPN · Maçkolik'; }
const tumMaclar = () => [...durum.maclar.values()].sort((a, b) => a.tarih.localeCompare(b.tarih) || a.lig.sira - b.lig.sira);

/** Bir günün maçları. Bugün için, dün başlayıp hâlâ süren maçlar da eklenir. */
function gununMaclari(gun) {
  return tumMaclar().filter(m => gorunurMu(m) && (m.gun === gun || (gun === durum.bugun && m.gun === dun() && m.durum.tip === 'canli')));
}
const canliMaclar = () => tumMaclar().filter(m => gorunurMu(m) && m.durum.tip === 'canli');

// ---------- Veri yükleme ----------
let zamanlayici = null;
async function yukle({ hafta = false } = {}) {
  const btn = $('#yenile');
  btn.classList.add('donuyor');
  const gunDegisti = trGun() !== durum.bugun;
  if (gunDegisti) { if (durum.seciliGun === durum.bugun) durum.seciliGun = trGun(); durum.bugun = trGun(); }
  const tamHafta = hafta || gunDegisti || Date.now() - durum.haftaYuklendi > 10 * 60 * 1000;
  const gunler = tamHafta ? [dun(), ...haftaGunleri()] : [dun(), durum.bugun];
  try {
    const yeni = await maclariGetir(gunler);
    golleriKontrolEt(yeni);
    const eksik = new Set(yeni.eksikGunler);
    // Gelen günlerin eski kayıtları silinir (iptal/taşınan maçlar kalmasın); gelemeyen günlerin kayıtları korunur
    const gelen = new Set(gunler.filter(g => !eksik.has(g)));
    for (const [id, m] of durum.maclar) if (gelen.has(m.gun)) durum.maclar.delete(id);
    if (tamHafta && !eksik.size) durum.haftaYuklendi = Date.now();
    for (const m of yeni) durum.maclar.set(m.id, m);
    // Pencere dışına çıkan maçları at
    const pencere = new Set([dun(), ...haftaGunleri()]);
    for (const [id, m] of durum.maclar) if (!pencere.has(m.gun)) durum.maclar.delete(id);
    durum.hata = eksik.size ? `Bazı günlerin maçları alınamadı (${hataNedeni(yeni.hata)}); birazdan tekrar denenecek.` : null;
    durum.cevrimdisi = false;
    durum.hataSayisi = eksik.size ? (durum.hataSayisi || 0) + 1 : 0;
    durum.sonGuncelleme = new Date();
    onbellegeYaz();
    arkaPlanGuncelle();
  } catch (h) {
    console.error(h);
    durum.cevrimdisi = true;
    durum.hataSayisi = (durum.hataSayisi || 0) + 1;
    const neden = hataNedeni(h);
    const saat = durum.sonGuncelleme?.toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    durum.hata = durum.maclar.size && saat
      ? `Maç verisi güncellenemedi (${neden}). ${saat} itibarıyla kayıtlı maçlar gösteriliyor; skorlar güncel olmayabilir.`
      : `Maç verisi alınamadı (${neden}). İnternet bağlantını kontrol et; birazdan tekrar denenecek.`;
  } finally {
    durum.ilkYukleme = false;
    btn.classList.remove('donuyor');
    ciz();
    planla();
  }
}

/** Sonraki yenilemeyi planla: canlı maç varsa ya da maç başlamak üzereyse 30 sn, yoksa 5 dk. */
function planla() {
  clearTimeout(zamanlayici);
  if (document.hidden) return;
  const simdi = Date.now();
  const yakinda = tumMaclar().some(m => m.durum.tip === 'once' && Math.abs(new Date(m.tarih) - simdi) < 15 * 60 * 1000);
  // Hata durumunda: ilk 3 denemede 10 sn, sonra 30 sn arayla yeniden denenir
  const sure = durum.hata && durum.hataSayisi <= 3 ? 10_000
    : (canliMaclar().length || yakinda || durum.hata) ? 30_000 : 5 * 60_000;
  zamanlayici = setTimeout(() => yukle(), sure);
}

// ---------- Gol algılama ----------
function golleriKontrolEt(yeniMaclar) {
  if (durum.ilkYukleme) return;
  for (const m of yeniMaclar) {
    const eski = durum.maclar.get(m.id);
    if (!eski || m.durum.tip !== 'canli') continue;
    const evArtti = Number(m.ev.skor) > Number(eski.ev.skor);
    const depArtti = Number(m.dep.skor) > Number(eski.dep.skor);
    if (!evArtti && !depArtti) continue;
    m._gol = Date.now();
    const atan = evArtti ? m.ev.ad : m.dep.ad;
    const metin = `GOL! ${atan} · ${m.ev.kisa} ${m.ev.skor}-${m.dep.skor} ${m.dep.kisa}`;
    const favori = macFavoriMi(m, durum.favoriler);
    if (favori || gorunurMu(m)) toast(metin);
    // Masaüstü ve Android'de sistem bildirimini arka plandaki nöbetçi gönderir (çift bildirim olmasın)
    if (!ARKA_PLAN && favori && durum.golBildirimi && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification('⚽ ' + metin, { body: m.lig.ad, icon: 'ikon-192.png', tag: 'gol-' + m.id }); } catch {}
    }
  }
}

let toastZaman;
function toast(metin) {
  const el = $('#bildirim');
  el.textContent = metin; el.hidden = false;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(toastZaman);
  toastZaman = setTimeout(() => { el.hidden = true; }, 5000);
}

// ---------- Çizim yardımcıları ----------
function zamanHucre(m) {
  if (m.durum.tip === 'canli') return `<span class="dk"><i class="nokta"></i>${esc(m.durum.etiket)}</span>`;
  if (m.durum.tip === 'bitti') return `<span class="etiket">${esc(m.durum.etiket)}</span>`;
  if (m.durum.tip === 'iptal') return `<span class="etiket">${esc(m.durum.etiket)}</span>`;
  return esc(m.saat);
}

/** Lig rozeti (renkli kısa kod) */
const rozet = l => `<span class="rozet" style="--r:${esc(l.renk)}">${esc(l.rozet)}</span>`;

/**
 * Takım logosu. Altta her zaman baş harfli rozet durur; logo yüklenirse üstüne gelir.
 * ESPN'in logo sunucusu Türkiye'de engelli olabildiği için logolar görsel aracıları üzerinden
 * sırayla denenir (wsrv.nl → wp.com → ESPN). Hiçbiri olmazsa baş harfler kalır.
 */
const calisanKaynak = new Map();   // ESPN logo adresi -> çalışan kaynak sırası
const bozukLogolar = new Set();    // hiçbir kaynaktan gelmeyen logolar
const basHarf = ad => ad.replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean).slice(0, 2)
  .map(k => k[0]).join('').toLocaleUpperCase('tr-TR') || '?';
function logoHtml(t, boyut = 22) {
  const harf = `<span class="harf">${esc(basHarf(t.ad).slice(0, boyut < 20 ? 1 : 2))}</span>`;
  let img = '';
  if (t.logo && !bozukLogolar.has(t.logo)) {
    const sira = calisanKaynak.get(t.logo) ?? 0;
    const src = logoKaynaklari(t.logo)[sira];
    img = `<img src="${esc(src)}" alt="" width="${boyut}" height="${boyut}" decoding="async" data-logo="${esc(t.logo)}" data-sira="${sira}" class="${calisanKaynak.has(t.logo) ? 'yuklendi' : ''}">`;
  }
  return `<span class="logo" style="--b:${boyut}px">${harf}${img}</span>`;
}
document.addEventListener('load', e => {
  const img = e.target;
  if (img.tagName === 'IMG' && img.dataset.logo) {
    calisanKaynak.set(img.dataset.logo, Number(img.dataset.sira)); img.classList.add('yuklendi');
  }
}, true);
document.addEventListener('error', e => {
  const img = e.target;
  if (img.tagName !== 'IMG' || !img.dataset.logo) return;
  const sonraki = Number(img.dataset.sira) + 1;
  const kaynaklar = logoKaynaklari(img.dataset.logo);
  if (sonraki < kaynaklar.length) { img.dataset.sira = sonraki; img.src = kaynaklar[sonraki]; }
  else { bozukLogolar.add(img.dataset.logo); img.remove(); }
}, true);

/** Listede kısa ad (Tottenham, Man United), detayda tam ad gösterilir. */
const listeAdi = t => (t.ad.length > 13 && t.kisa && t.kisa !== '?') ? t.kisa : t.ad;

function takimHucre(t, taraf, m, sonuc) {
  const yildiz = favoriMi(t.ad, durum.favoriler) ? '<span class="yildiz" title="Favori">★</span>' : '';
  return `<div class="takim ${taraf} ${sonuc}" title="${esc(t.ad)}">${logoHtml(t)}<span class="ad">${esc(listeAdi(t))}</span>${yildiz}</div>`;
}

function skorYazi(t, m) {
  if (m.durum.tip === 'once' || m.durum.tip === 'iptal') return m.durum.tip === 'once' ? '' : '–';
  return esc(t.skor) + (t.penalti != null ? `<sup style="font-size:10px;opacity:.7"> (${esc(t.penalti)})</sup>` : '');
}

function macHtml(m) {
  const fav = macFavoriMi(m, durum.favoriler);
  let evS = '', depS = '';
  if (m.durum.tip === 'bitti') {
    const e = Number(m.ev.skor) + (m.ev.penalti ?? 0) / 100, d = Number(m.dep.skor) + (m.dep.penalti ?? 0) / 100;
    if (e > d) depS = 'kaybeden'; else if (d > e) evS = 'kaybeden';
  }
  const gol = m._gol && Date.now() - m._gol < 6000 ? 'gol' : '';
  const acik = durum.acikDetay.has(m.id);
  const kanalSinif = m.kanal ? 'tv' : 'tv bilinmiyor';
  return `
  <article class="mac ${m.durum.tip} ${fav ? 'favori' : ''} ${gol}" data-id="${esc(m.id)}">
    <button class="mac-ozet" aria-expanded="${acik}" data-ac="${esc(m.id)}">
      <div class="zaman">${zamanHucre(m)}</div>
      ${takimHucre(m.ev, 'ev', m, evS)}
      <div class="skor ev ${evS}">${skorYazi(m.ev, m)}</div>
      <div class="skor dep ${depS}">${skorYazi(m.dep, m)}</div>
      ${takimHucre(m.dep, 'dep', m, depS)}
      <div class="kanal"><span class="${kanalSinif}">📺 ${esc(kanalYazi(m))}</span></div>
    </button>
    ${acik ? detayHtml(m) : ''}
  </article>`;
}

function detayHtml(m) {
  const olaylar = m.olaylar.length ? `<ul class="olaylar">${m.olaylar.map(o => {
    const yazi = `<span class="ik-${o.tur}">${esc(o.oyuncu)}${o.penalti ? ' (P)' : ''}${o.kendi ? ' (K.K.)' : ''}</span>`;
    return `<li><span class="ev-o">${o.taraf === 'ev' ? yazi : ''}</span><span class="dk">${esc(o.dakika)}</span><span>${o.taraf === 'dep' ? yazi : ''}</span></li>`;
  }).join('')}</ul>` : (m.durum.tip === 'once' ? '' : '<p style="margin:0 0 10px">Henüz gol yok.</p>');
  const bilgi = [
    m.durum.tip !== 'once' ? `🕒 ${esc(m.saat)}` : `📅 ${esc(gunYazi(m.gun, { day: 'numeric', month: 'long', weekday: 'long' }))}`,
    m.stad ? `🏟️ ${esc(m.stad)}` : '',
    m.dijital ? `🌐 ${esc(m.dijital)}` : '',
  ].filter(Boolean).map(s => `<span>${s}</span>`).join('');
  const favBtn = t => {
    const secili = favoriMi(t.ad, durum.favoriler);
    return `<button class="fav-btn ${secili ? 'secili' : ''}" data-fav="${esc(t.ad)}">${secili ? '★' : '☆'} ${esc(t.ad)}</button>`;
  };
  return `<div class="detay">${olaylar}<div class="detay-bilgi">${bilgi}</div><div class="fav-butonlar">${favBtn(m.ev)}${favBtn(m.dep)}</div></div>`;
}

function grupHtml(baslik, maclar, { sinif = '', bayrak = '', kanalOzet = '' } = {}) {
  return `<section class="bolum ${sinif}">
    <div class="bolum-baslik">${bayrak ? `<span class="bayrak">${bayrak}</span>` : ''}<span class="ad">${esc(baslik)}</span>
      <span class="kanal-ozet">${esc(kanalOzet)}</span></div>
    <div class="liste">${maclar.map(macHtml).join('')}</div>
  </section>`;
}

function listeHtml(maclar, { favoriAyri = true } = {}) {
  let html = '';
  let kalan = maclar;
  if (durum.ligFiltre) kalan = kalan.filter(m => m.lig.id === durum.ligFiltre);
  if (favoriAyri && !durum.ligFiltre) {
    const fav = kalan.filter(m => macFavoriMi(m, durum.favoriler));
    if (fav.length) html += grupHtml('Favorilerin', fav, { sinif: 'favori-bolum', bayrak: '★' });
  }
  for (const g of ligeGoreGrupla(kalan)) {
    html += grupHtml(g.lig.ad, g.maclar, { bayrak: rozet(g.lig), kanalOzet: ligKanalOzeti(g.lig) ? `📺 ${ligKanalOzeti(g.lig)}` : '' });
  }
  return html;
}

function bosHtml(ikon, baslik, metin, dugme = '') {
  return `<div class="bos-durum"><div class="buyuk">${ikon}</div><h2>${esc(baslik)}</h2><p>${esc(metin)}</p>${dugme}</div>`;
}

// ---------- Görünümler ----------
function cizBugun() {
  const maclar = gununMaclari(durum.bugun);
  if (!maclar.length) {
    const sonraki = tumMaclar().find(m => gorunurMu(m) && m.gun > durum.bugun);
    return bosHtml('🌙', 'Bugün maç yok', sonraki
      ? `Sıradaki maç: ${gunYazi(sonraki.gun, { day: 'numeric', month: 'long', weekday: 'long' })} ${sonraki.saat} · ${sonraki.ev.ad} – ${sonraki.dep.ad}`
      : 'Takip ettiğin liglerde bu hafta maç görünmüyor.',
      '<button class="dugme" data-git="hafta">Bu haftaya bak →</button>');
  }
  return listeHtml(maclar);
}

function cizHafta() {
  const maclar = gununMaclari(durum.seciliGun);
  if (!maclar.length) return bosHtml('📅', `${gunYazi(durum.seciliGun, { day: 'numeric', month: 'long', weekday: 'long' })}`, 'Bu gün takip ettiğin liglerde maç yok.');
  return listeHtml(maclar);
}

function cizFavoriler() {
  if (!durum.favoriler.length) {
    return bosHtml('★', 'Henüz favori takımın yok', 'Bir maça dokunup takımın yanındaki yıldıza bas ya da Ayarlar\'dan takım ekle.',
      '<button class="dugme" data-git="ayarlar">Takım ekle</button>');
  }
  const maclar = tumMaclar().filter(m => (m.gun >= durum.bugun || m.durum.tip === 'canli') && macFavoriMi(m, durum.favoriler));
  let html = `<div class="etiketler" style="margin:12px 4px 0">${durum.favoriler.map(f => `<span class="etiket-cip">★ ${esc(f)}</span>`).join('')}</div>`;
  if (!maclar.length) return html + bosHtml('🗓️', 'Bu hafta favorilerinin maçı yok', 'Yeni maçlar fikstüre girince burada görünecek.');
  const gunler = [...new Set(maclar.map(m => m.gun))];
  for (const g of gunler) {
    const baslik = g === durum.bugun ? 'Bugün' : g === gunEkle(durum.bugun, 1) ? 'Yarın' : gunYazi(g, { day: 'numeric', month: 'long', weekday: 'long' });
    html += grupHtml(baslik, maclar.filter(m => m.gun === g));
  }
  return html;
}

function cizAyarlar() {
  return `
  <div class="ayar-izgara">
    <div>
      <section class="kart">
        <h2>★ Favori takımlar</h2>
        <p>Favori takımlarının maçları listenin en üstünde çıkar.</p>
        <input id="takim-ara" class="arama" type="search" placeholder="Takım ara veya adını yazıp Enter'a bas…" autocomplete="off">
        <div id="oneriler" class="oneriler"></div>
        <div class="etiketler">${durum.favoriler.map(f => `<span class="etiket-cip">★ ${esc(f)}<button data-sil="${esc(f)}" aria-label="${esc(f)} favorilerden çıkar">✕</button></span>`).join('') || '<span style="color:var(--cok-soluk);font-size:14px">Henüz favori yok.</span>'}</div>
        <div class="etiketler">${POPULER_TAKIMLAR.filter(t => !favoriMi(t, durum.favoriler)).map(t => `<button class="cip" data-fav="${esc(t)}">+ ${esc(t)}</button>`).join('')}</div>
      </section>
      <section class="kart">
        <h2>🔔 Gol bildirimi</h2>
        <p>${ARKA_PLAN?.tur === 'masaustu'
          ? 'Favori takımın gol atınca Windows bildirimi gelir; uygulama kapalıyken de. Pencereyi kapatınca Maç Günü saat yanındaki simge olarak çalışmaya devam eder ve bilgisayar açılınca arka planda başlar. Tamamen kapatmak için simgeye sağ tıklayıp Çıkış\'ı seç.'
          : ARKA_PLAN?.tur === 'android'
            ? 'Favori takımın gol atınca bildirim gelir; uygulama kapalıyken de. Favori takımının maçı sürerken bildirim çubuğunda küçük bir "izleniyor" bildirimi görünür. Bildirimler gecikiyorsa pil kısıtlamasını kaldır.'
            : 'Uygulama açıkken favori takımın gol atınca bildirim göster. (Uygulama kapalıyken bildirim için Android ya da Windows uygulamasını kullan.)'}</p>
        <label class="anahtar"><input type="checkbox" id="gol-bildirim" ${durum.golBildirimi ? 'checked' : ''}> Favori takım golünde bildirim</label>
        ${durum.golBildirimi && !durum.favoriler.length ? '<p style="margin-top:8px">Bildirim için önce bir favori takım ekle.</p>' : ''}
        ${ARKA_PLAN && durum.golBildirimi ? `<div class="etiketler" style="margin-top:10px"><button class="cip" id="gol-deneme">Deneme bildirimi gönder</button>${ARKA_PLAN.tur === 'android' ? '<button class="cip" id="pil-ayari">Pil kısıtlamasını kaldır</button>' : ''}</div>` : ''}
      </section>
    </div>
    <div>
      <section class="kart">
        <h2>🏆 Gösterilen ligler ve kanallar</h2>
        <p>İşaretini kaldırdığın ligler listede görünmez. Kanallar 2026-27 sezonu yayıncılarıdır; milli maçlarda kanal yalnızca Türkiye'nin maçları için geçerlidir. Son iki gruptaki liglerin Türkiye yayıncısı bilinmiyor.${mackolikLigleri().length ? ' "Maçkolik" gruplarındaki ligler mackolik.com\'dan gelir (yalnızca masaüstü ve Android uygulamasında); yayıncıları bilinmiyor.' : ''}</p>
        ${[...LIG_GRUPLARI, ...new Set(mackolikLigleri().map(l => l.grup))].map(grup => {
          const ligler = [...LIGLER, ...mackolikLigleri()].filter(l => l.grup === grup);
          const acik = ligler.filter(l => ligAcikMi(l.id)).length;
          const kalabalik = ligler.length > 20;
          return `
        <details class="lig-grup" data-grup="${esc(grup)}" ${!kalabalik || acikGruplar.has(grup) ? 'open' : ''}>
        <summary class="lig-grup-baslik">${esc(grup)} <span class="sayi">${acik}/${ligler.length}</span>
          <button class="mini-dugme" data-grup-ac="${esc(grup)}" data-deger="${acik < ligler.length ? 1 : 0}">${acik < ligler.length ? 'Tümünü aç' : 'Tümünü kapat'}</button></summary>
        <div class="lig-anahtarlari">${ligler.map(l => `
          <label class="anahtar"><input type="checkbox" data-lig="${l.id}" ${ligAcikMi(l.id) ? 'checked' : ''}>
            <span>${rozet(l)} ${esc(l.ad)}</span><span class="kanal-k">${esc(ligKanalOzeti(l) || 'Kanal bilinmiyor')}${l.dijital ? `<br>${esc(l.dijital)}` : ''}</span></label>`).join('')}
        </div></details>`;
        }).join('')}
      </section>
    </div>
  </div>`;
}

function oneriCiz(sorgu) {
  const kutu = $('#oneriler');
  if (!kutu) return;
  const q = adNormalize(sorgu);
  if (!q) { kutu.innerHTML = ''; return; }
  const takimlar = new Map();
  for (const m of tumMaclar()) for (const t of [m.ev, m.dep]) if (!takimlar.has(t.ad)) takimlar.set(t.ad, t);
  for (const p of POPULER_TAKIMLAR) if (![...takimlar.keys()].some(k => adNormalize(k) === adNormalize(p))) takimlar.set(p, { ad: p, logo: '' });
  const sonuc = [...takimlar.values()].filter(t => adNormalize(t.ad).includes(q)).slice(0, 12);
  kutu.innerHTML = sonuc.map(t => {
    const ekli = favoriMi(t.ad, durum.favoriler);
    return `<button class="oneri" data-fav="${esc(t.ad)}">${logoHtml(t, 20)}${esc(t.ad)}<span class="${ekli ? 'ekli' : 'ekle'}">${ekli ? '★ Ekli' : '+ Ekle'}</span></button>`;
  }).join('') || `<div style="padding:8px 10px;color:var(--cok-soluk);font-size:14px">Bu hafta oynayan takımlarda bulunamadı. Enter'a basarak "${esc(sorgu)}" adını yine de ekleyebilirsin.</div>`;
}

// ---------- Ana çizim ----------
const BASLIK = { bugun: 'Bugün', hafta: 'Bu Hafta', favoriler: 'Favorilerim', ayarlar: 'Ayarlar' };

function ciz() {
  const g = durum.gorunum;
  document.querySelectorAll('[data-gorunum]').forEach(b => b.classList.toggle('aktif', b.dataset.gorunum === g));
  $('#baslik').textContent = BASLIK[g];
  $('#alt-baslik').textContent = g === 'hafta'
    ? `${gunYazi(durum.bugun, { day: 'numeric', month: 'long' })} – ${gunYazi(gunEkle(durum.bugun, 6), { day: 'numeric', month: 'long' })}`
    : gunYazi(durum.bugun);

  // Canlı rozet ve şerit
  const canli = canliMaclar();
  const canliRozet = $('#canli-rozet');
  canliRozet.hidden = !canli.length; canliRozet.querySelector('b').textContent = canli.length;
  const serit = $('#canli-serit');
  const seritGoster = canli.length > 0 && (g === 'bugun' || g === 'favoriler');
  serit.hidden = !seritGoster;
  if (seritGoster) {
    const sirali = [...canli].sort((a, b) => macFavoriMi(b, durum.favoriler) - macFavoriMi(a, durum.favoriler));
    serit.innerHTML = sirali.map(m => `
      <button class="canli-kart" data-kaydir="${esc(m.id)}">
        <div class="ust-satir"><span>${rozet(m.lig)} ${esc(m.lig.ad)}</span><span class="dk"><i class="nokta"></i>${esc(m.durum.etiket)}</span></div>
        <div class="satir">${logoHtml(m.ev, 18)}<span class="isim">${esc(m.ev.ad)}</span><b>${esc(m.ev.skor)}</b></div>
        <div class="satir">${logoHtml(m.dep, 18)}<span class="isim">${esc(m.dep.ad)}</span><b>${esc(m.dep.skor)}</b></div>
      </button>`).join('');
  }

  // Gün çipleri (hafta)
  const gunCip = $('#gun-cipleri');
  gunCip.hidden = g !== 'hafta';
  if (g === 'hafta') {
    gunCip.innerHTML = haftaGunleri().map(gun => {
      const n = gununMaclari(gun).length;
      const ust = gun === durum.bugun ? 'Bugün' : gun === gunEkle(durum.bugun, 1) ? 'Yarın' : gunYazi(gun, { weekday: 'short' });
      return `<button class="cip ${gun === durum.seciliGun ? 'aktif' : ''} ${n ? '' : 'bos'}" data-gun="${gun}"><b>${esc(ust)}</b><small>${esc(gunYazi(gun, { day: 'numeric', month: 'short' }))} · ${n}</small></button>`;
    }).join('');
  }

  // Lig filtreleri (telefonda çip, PC'de yan menü)
  const ligGun = g === 'hafta' ? durum.seciliGun : durum.bugun;
  const sayac = new Map();
  for (const m of gununMaclari(ligGun)) sayac.set(m.lig.id, (sayac.get(m.lig.id) || 0) + 1);
  if (durum.ligFiltre && !sayac.has(durum.ligFiltre)) durum.ligFiltre = null;
  const filtreGoster = g === 'bugun' || g === 'hafta';
  const ligCip = $('#lig-cipleri');
  ligCip.hidden = !filtreGoster || sayac.size < 2;
  const toplam = [...sayac.values()].reduce((a, b) => a + b, 0);
  const ligListesi = LIGLER.filter(l => sayac.has(l.id));
  ligCip.innerHTML = `<button class="cip ${durum.ligFiltre ? '' : 'aktif'}" data-lig-filtre="">Tümü <span class="sayi">${toplam}</span></button>` +
    ligListesi.map(l => `<button class="cip ${durum.ligFiltre === l.id ? 'aktif' : ''}" data-lig-filtre="${l.id}">${rozet(l)} ${esc(l.ad)} <span class="sayi">${sayac.get(l.id)}</span></button>`).join('');
  $('#yan-ligler').innerHTML = filtreGoster
    ? `<button class="yan-lig ${durum.ligFiltre ? '' : 'aktif'}" data-lig-filtre="">⚽ Tüm ligler <span class="sayi">${toplam}</span></button>` +
      ligListesi.map(l => `<button class="yan-lig ${durum.ligFiltre === l.id ? 'aktif' : ''}" data-lig-filtre="${l.id}">${rozet(l)} ${esc(l.ad)} <span class="sayi">${sayac.get(l.id)}</span></button>`).join('')
    : LIGLER.filter(l => !l.diger && ligAcikMi(l.id)).map(l => `<div class="yan-lig">${rozet(l)} ${esc(l.ad)}</div>`).join('')
      + (() => { const n = LIGLER.filter(l => l.diger && ligAcikMi(l.id)).length; return n ? `<div class="yan-lig soluk">+ ${n} diğer lig</div>` : ''; })();

  // İçerik
  const icerik = $('#icerik');
  let html = '';
  if (durum.hata) html += `<div class="hata ${durum.cevrimdisi && durum.maclar.size ? 'cevrimdisi' : ''}">${durum.cevrimdisi && durum.maclar.size ? '📴' : '⚠️'} ${esc(durum.hata)}</div>`;
  if (durum.ilkYukleme) html += '<div class="yukleniyor"><span></span><span></span><span></span></div>';
  else html += (g === 'hafta' ? cizHafta : g === 'favoriler' ? cizFavoriler : g === 'ayarlar' ? cizAyarlar : cizBugun)();
  // Ayarlar'da arama kutusuna yazarken içerik yeniden çizilmesin
  const arama = $('#takim-ara');
  const aramaDegeri = arama?.value, odakta = document.activeElement === arama;
  icerik.innerHTML = html;
  if (g === 'ayarlar') {
    const yeni = $('#takim-ara');
    if (aramaDegeri) { yeni.value = aramaDegeri; oneriCiz(aramaDegeri); }
    if (odakta) yeni.focus();
  }

  $('#son-guncelleme').textContent = durum.sonGuncelleme
    ? 'Son güncelleme ' + durum.sonGuncelleme.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '';
}

// ---------- Etkileşimler ----------
function gorunumDegistir(g) {
  durum.gorunum = g;
  durum.ligFiltre = null;
  history.replaceState(null, '', '#' + g);
  ciz();
  window.scrollTo({ top: 0 });
}

function favoriDegistir(ad) {
  const varMi = favoriMi(ad, durum.favoriler);
  durum.favoriler = varMi
    ? durum.favoriler.filter(f => !favoriMi(ad, [f]))
    : [...durum.favoriler, ad];
  yaz(ANAHTAR.fav, durum.favoriler);
  toast(varMi ? `${ad} favorilerden çıkarıldı` : `★ ${ad} favorilere eklendi`);
  arkaPlanGuncelle();
  ciz();
}

document.addEventListener('click', async e => {
  const t = e.target.closest('button, input');
  if (!t) return;
  if (t.dataset.grupAc !== undefined) {
    e.preventDefault();
    const ac = t.dataset.deger === '1';
    for (const l of [...LIGLER, ...mackolikLigleri()]) if (l.grup === t.dataset.grupAc) durum.ligSecimi[l.id] = ac;
    yaz(ANAHTAR.secim, durum.ligSecimi);
    return ciz();
  }
  if (t.id === 'gol-deneme') return ARKA_PLAN?.deneme().catch(() => toast('Deneme bildirimi gönderilemedi'));
  if (t.id === 'pil-ayari') return ARKA_PLAN?.pil?.().catch(() => toast('Pil ayarları açılamadı'));
  if (t.dataset.gorunum) return gorunumDegistir(t.dataset.gorunum);
  if (t.dataset.git) return gorunumDegistir(t.dataset.git);
  if (t.dataset.fav) { e.stopPropagation(); return favoriDegistir(t.dataset.fav); }
  if (t.dataset.sil) return favoriDegistir(t.dataset.sil);
  if (t.dataset.gun) { durum.seciliGun = t.dataset.gun; durum.ligFiltre = null; return ciz(); }
  if ('ligFiltre' in t.dataset) { durum.ligFiltre = t.dataset.ligFiltre ? Number(t.dataset.ligFiltre) : null; return ciz(); }
  if (t.dataset.ac) {
    const id = t.dataset.ac;
    durum.acikDetay.has(id) ? durum.acikDetay.delete(id) : durum.acikDetay.add(id);
    return ciz();
  }
  if (t.dataset.kaydir) {
    durum.acikDetay.add(t.dataset.kaydir);
    durum.ligFiltre = null;
    ciz();
    document.querySelector(`.mac[data-id="${CSS.escape(t.dataset.kaydir)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  if (t.id === 'yenile') return yukle({ hafta: true });
});

document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.lig) {
    const id = Number(t.dataset.lig);
    durum.ligSecimi[id] = t.checked;
    yaz(ANAHTAR.secim, durum.ligSecimi);
    ciz();
  }
  if (t.id === 'gol-bildirim') {
    if (t.checked && ARKA_PLAN) {
      const izin = await ARKA_PLAN.izin().catch(() => false);
      if (!izin) { t.checked = false; toast('Bildirim izni verilmedi'); }
    } else if (t.checked && 'Notification' in window && Notification.permission !== 'granted') {
      const izin = await Notification.requestPermission();
      if (izin !== 'granted') { t.checked = false; toast('Bildirim izni verilmedi'); }
    }
    durum.golBildirimi = t.checked;
    yaz(ANAHTAR.bildirim, durum.golBildirimi);
    arkaPlanGuncelle();
    ciz();
  }
});

document.addEventListener('input', e => { if (e.target.id === 'takim-ara') oneriCiz(e.target.value); });
document.addEventListener('keydown', e => {
  if (e.target.id === 'takim-ara' && e.key === 'Enter') {
    const ad = e.target.value.trim();
    if (ad && !favoriMi(ad, durum.favoriler)) { e.target.value = ''; favoriDegistir(ad); }
    e.target.blur();   // telefonda ekran klavyesi kapansın, eklenen takım ve ayarlar görünsün
  }
});

// Bağlantı geri gelince beklemeden yenile
window.addEventListener('online', () => yukle());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(zamanlayici);
  else yukle();
});
window.addEventListener('hashchange', () => {
  const g = location.hash.slice(1);
  if (BASLIK[g] && g !== durum.gorunum) gorunumDegistir(g);
});

// Çevrimdışı açılış ve ana ekrana ekleme için (yalnızca web sürümünde; APK/EXE'de dosyalar zaten cihazda)
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.Capacitor) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

ciz();
yukle({ hafta: true });

document.addEventListener('toggle', e => {
  const d = e.target;
  if (d.matches?.('details.lig-grup')) d.open ? acikGruplar.add(d.dataset.grup) : acikGruplar.delete(d.dataset.grup);
}, true);
