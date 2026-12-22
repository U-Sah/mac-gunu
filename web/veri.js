// Maç verisini ESPN'in herkese açık skor servisinden çeker ve sade bir yapıya çevirir.
// Hem tarayıcı (app.js) hem Node (mail/gonder.mjs) kullanır; ikisinde de global fetch var.
import { LIGLER, ligBul } from './ligler.js?v=4';

const KAYNAK = 'https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard';
export const SAAT_DILIMI = 'Europe/Istanbul';

// ---------- Tarih yardımcıları (hepsi Türkiye saatine göre) ----------
const gunBicim = new Intl.DateTimeFormat('en-CA', { timeZone: SAAT_DILIMI, year: 'numeric', month: '2-digit', day: '2-digit' });
const saatBicim = new Intl.DateTimeFormat('tr-TR', { timeZone: SAAT_DILIMI, hour: '2-digit', minute: '2-digit' });

/** Date -> 'YYYY-MM-DD' (İstanbul) */
export const trGun = (tarih = new Date()) => gunBicim.format(tarih);

/** 'YYYY-MM-DD' + n gün */
export function gunEkle(gun, n) {
  const [y, a, g] = gun.split('-').map(Number);
  const d = new Date(Date.UTC(y, a - 1, g + n, 12));
  return d.toISOString().slice(0, 10);
}

/** 'YYYY-MM-DD' -> '22 Aralık Salı' gibi */
export function gunYazi(gun, secenek = { day: 'numeric', month: 'long', weekday: 'long' }) {
  const [y, a, g] = gun.split('-').map(Number);
  return new Intl.DateTimeFormat('tr-TR', { ...secenek, timeZone: 'UTC' }).format(new Date(Date.UTC(y, a - 1, g, 12)));
}

// ---------- Takım adı eşleştirme (favoriler için) ----------
const TAKMA_ADLAR = { turkey: 'turkiye' };
export function adNormalize(ad = '') {
  const s = ad.toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  return TAKMA_ADLAR[s] || s;
}
/** Takım adı favori listesindeki bir adla eşleşiyor mu? ("Galatasaray" ~ "Galatasaray SK") */
export function favoriMi(takimAdi, favoriler) {
  const t = adNormalize(takimAdi);
  return favoriler.some(f => {
    const n = adNormalize(f);
    return n && (t === n || t.startsWith(n + ' ') || n.startsWith(t + ' '));
  });
}
export const macFavoriMi = (mac, favoriler) => favoriMi(mac.ev.ad, favoriler) || favoriMi(mac.dep.ad, favoriler);

// ---------- Durum çevirisi ----------
const DURUM_ETIKET = {
  STATUS_HALFTIME: 'İY',
  STATUS_FULL_TIME: 'MS',
  STATUS_FINAL: 'MS',
  STATUS_FINAL_AET: 'UZ',
  STATUS_FINAL_PEN: 'PEN',
  STATUS_END_OF_REGULATION: '90+',
  STATUS_END_OF_EXTRATIME: 'UZ Sonu',
  STATUS_SHOOTOUT: 'Penaltılar',
  STATUS_POSTPONED: 'Ertelendi',
  STATUS_CANCELED: 'İptal',
  STATUS_ABANDONED: 'Yarıda kaldı',
  STATUS_SUSPENDED: 'Durduruldu',
  STATUS_DELAYED: 'Gecikti',
};

function durumCevir(st) {
  const tip = st?.type || {};
  const ad = tip.name || '';
  if (['STATUS_POSTPONED', 'STATUS_CANCELED', 'STATUS_ABANDONED'].includes(ad)) {
    return { tip: 'iptal', etiket: DURUM_ETIKET[ad] };
  }
  if (tip.state === 'in') {
    const etiket = DURUM_ETIKET[ad] || (st.displayClock && st.displayClock !== "0'" ? st.displayClock : 'Canlı');
    return { tip: 'canli', etiket };
  }
  if (tip.state === 'post') return { tip: 'bitti', etiket: DURUM_ETIKET[ad] || 'MS' };
  return { tip: 'once', etiket: '' };
}

// ---------- Dönüştürme ----------
function takim(c) {
  return {
    id: c?.team?.id,
    ad: c?.team?.displayName || c?.team?.name || '?',
    kisa: c?.team?.shortDisplayName || c?.team?.abbreviation || '?',
    logo: c?.team?.logo || '',
    skor: c?.score ?? '',
    penalti: c?.shootoutScore ?? null,
  };
}

function macCevir(e) {
  const ligId = Number((e.uid || '').match(/~l:(\d+)/)?.[1]);
  const lig = ligBul(ligId);
  if (!lig) return null;
  const c = e.competitions?.[0] || {};
  const evC = c.competitors?.find(x => x.homeAway === 'home') || c.competitors?.[0];
  const depC = c.competitors?.find(x => x.homeAway === 'away') || c.competitors?.[1];
  const ev = takim(evC), dep = takim(depC);
  const tarih = new Date(e.date);
  const olaylar = (c.details || [])
    .filter(d => d.scoringPlay || d.redCard)
    .map(d => ({
      tur: d.scoringPlay ? 'gol' : 'kirmizi',
      dakika: d.clock?.displayValue || '',
      taraf: d.team?.id === ev.id ? 'ev' : 'dep',
      oyuncu: d.athletesInvolved?.[0]?.shortName || d.athletesInvolved?.[0]?.displayName || '',
      penalti: !!d.penaltyKick,
      kendi: !!d.ownGoal,
    }));
  // Milli maç yayıncısı yalnızca Türkiye'nin oynadığı maçlar için geçerli
  const kanalGecerli = !lig.sadeceTurkiye || favoriMi(ev.ad, ['Türkiye']) || favoriMi(dep.ad, ['Türkiye']);
  return {
    id: e.id,
    tarih: tarih.toISOString(),
    gun: trGun(tarih),
    saat: saatBicim.format(tarih),
    lig,
    kanal: kanalGecerli ? lig.kanal : null,
    dijital: kanalGecerli ? lig.dijital : null,
    ev, dep,
    durum: durumCevir(e.status),
    olaylar,
    stad: c.venue?.fullName || e.venue?.displayName || '',
  };
}

const ISTEK_SURESI = 12_000;   // tek istek en fazla bu kadar beklenir

/** Android uygulamasında Capacitor'ın yerel (WebView dışı) HTTP katmanı varsa onu döndürür */
function yerelHttp() {
  const cap = typeof window !== 'undefined' ? window.Capacitor : undefined;
  return cap?.isNativePlatform?.() && typeof cap.nativePromise === 'function' ? cap : null;
}

/**
 * Tek istek. Android uygulamasında istek WebView yerine Android'in kendi bağlantısıyla yapılır:
 * ESPN'in bot koruması (Akamai) tarayıcı bileşeninden gelen istekleri reddedebiliyor; uygulama
 * kendini açıkça tanıtınca kabul ediyor (masaüstü uygulamasındaki düzeltmeyle aynı yöntem).
 */
async function tekIstek(url) {
  const cap = yerelHttp();
  if (cap) {
    const r = await cap.nativePromise('CapacitorHttp', 'request', {
      url, method: 'GET', responseType: 'json',
      headers: { 'User-Agent': 'MacGunu/1 (Android; mobil uygulama)', 'Accept': 'application/json' },
      connectTimeout: ISTEK_SURESI, readTimeout: ISTEK_SURESI,
    });
    if (r.status !== 200) throw new Error('HTTP ' + r.status);
    return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
  }
  // Eski tarayıcılarda AbortSignal.timeout yoksa zaman sınırı olmadan istenir
  const sinyal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(ISTEK_SURESI) : undefined;
  const r = await fetch(url, { cache: 'no-store', signal: sinyal });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return await r.json();
}

async function getir(url, deneme = 3) {
  for (let i = 0; ; i++) {
    try {
      return await tekIstek(url);
    } catch (h) {
      // Tarayıcı çevrimdışıysa boşuna bekleme
      if (i >= deneme || (typeof navigator !== 'undefined' && navigator.onLine === false)) throw h;
      await new Promise(res => setTimeout(res, 800 * 2 ** i));
    }
  }
}

/** Hatayı kullanıcıya gösterilecek kısa bir nedene çevirir ("ESPN yanıtı: HTTP 403", "zaman aşımı"...) */
export function hataNedeni(h) {
  const m = String(h?.message || h || '');
  if (/^HTTP \d+/.test(m)) return 'ESPN yanıtı: ' + m;
  if (h?.name === 'TimeoutError' || h?.name === 'AbortError') return 'ESPN zaman aşımına uğradı';
  if (h?.name === 'SyntaxError') return 'ESPN geçersiz veri gönderdi';
  if (/timed? ?out|zaman/i.test(m)) return 'ESPN zaman aşımına uğradı';
  return 'bağlantı kurulamadı';
}

/**
 * Verilen Türkiye günlerinin ('YYYY-MM-DD') maçlarını getirir.
 * ESPN günleri ABD saatine göre böldüğü için her günün bir öncesi de çekilir.
 */
export async function maclariGetir(gunler) {
  const istenen = new Set(gunler);
  const espnGunleri = new Set();
  for (const g of gunler) { espnGunleri.add(g); espnGunleri.add(gunEkle(g, -1)); }
  const espnListe = [...espnGunleri];
  // Bir günün isteği başarısız olsa bile diğer günler gösterilir; hepsi başarısızsa hata fırlatılır
  const sonuclar = await Promise.allSettled(
    espnListe.map(g => getir(`${KAYNAK}?dates=${g.replace(/-/g, '')}`))
  );
  const basarisiz = espnListe.filter((_, i) => sonuclar[i].status === 'rejected');
  if (basarisiz.length === espnListe.length) throw sonuclar[0].reason;
  // ESPN günü D, Türkiye'nin D ve D+1 günlerini etkiler: bu günlerin listesi eksik olabilir
  const eksik = new Set();
  for (const g of basarisiz) for (const t of [g, gunEkle(g, 1)]) if (istenen.has(t)) eksik.add(t);
  const gorulen = new Map();
  for (const s of sonuclar) for (const e of (s.status === 'fulfilled' && s.value.events) || []) {
    if (gorulen.has(e.id)) continue;
    const m = macCevir(e);
    if (m && istenen.has(m.gun)) gorulen.set(e.id, m);
  }
  const liste = [...gorulen.values()].sort((a, b) =>
    a.tarih.localeCompare(b.tarih) || a.lig.sira - b.lig.sira);
  liste.eksikGunler = [...eksik];
  liste.hata = basarisiz.length ? sonuclar.find(s => s.status === 'rejected').reason : null;
  return liste;
}

/** Maçları lige göre gruplar (lig sırasına göre) */
export function ligeGoreGrupla(maclar) {
  const g = new Map();
  for (const m of maclar) {
    if (!g.has(m.lig.id)) g.set(m.lig.id, { lig: m.lig, maclar: [] });
    g.get(m.lig.id).maclar.push(m);
  }
  return [...g.values()].sort((a, b) => a.lig.sira - b.lig.sira);
}

/** Maçın kanalı (maç bazında; milli maçlarda yalnızca Türkiye maçları için dolu) */
export const kanalYazi = mac => mac.kanal || 'Kanal bilinmiyor';

/** Lig başlığında gösterilecek kanal özeti */
export const ligKanalOzeti = lig => lig.kanal ? (lig.sadeceTurkiye ? `${lig.kanal} (Türkiye maçları)` : lig.kanal) : '';

/** Logo adresini, Türkiye'de erişilemeyen ESPN sunucusu yerine görsel aracıları üzerinden verir. */
export function logoKaynaklari(url, boyut = 64) {
  if (!url) return [];
  const yol = url.replace(/^https?:\/\//, '');
  return [
    `https://wsrv.nl/?url=${encodeURIComponent(yol)}&w=${boyut}&h=${boyut}&fit=contain&output=png`,
    `https://i0.wp.com/${yol}?w=${boyut}`,
    url,
  ];
}
export { LIGLER };
