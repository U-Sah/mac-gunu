// Maç verisini ESPN'in herkese açık skor servisinden çeker ve sade bir yapıya çevirir.
// Hem tarayıcı (app.js) hem Node (mail/gonder.mjs) kullanır; ikisinde de global fetch var.
import { LIGLER, ligBul, ligKaydet } from './ligler.js?v=4';

const KAYNAK = 'https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard';
export const SAAT_DILIMI = 'Europe/Istanbul';
// Ek kaynak: Maçkolik (Türk alt ligleri vb.). Tarayıcıdaki web sürümü kullanamaz (site CORS izni vermiyor);
// masaüstü, Android ve sabah maili kullanır.
const MACKOLIK = 'https://www.mackolik.com/perform/p0/ajax/components/competition/livescores/json';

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

// ---------- Maçkolik ----------
/** Maçkolik bu ortamda kullanılabilir mi? (Node, Android uygulaması, masaüstü uygulaması) */
export function mackolikKullanilabilir() {
  if (typeof window === 'undefined') return true;
  return !!yerelHttp() || window.location?.protocol === 'app:';
}

const mkOnbellek = new Map();   // gün -> { zaman, veri }: aynı günü kısa sürede tekrar indirmemek için
export const mackolikOnbellekTemizle = () => mkOnbellek.clear();

async function mackolikGunu(gun) {
  const k = mkOnbellek.get(gun);
  const omur = gun === trGun() ? 60_000 : 10 * 60_000;
  if (k && Date.now() - k.zaman < omur) return k.veri;
  const j = await getir(`${MACKOLIK}?sports%5B%5D=Soccer&matchDate=${gun}`, 2);
  if (j?.status !== 'success' || !j.data) throw new Error('Maçkolik geçersiz veri');
  mkOnbellek.set(gun, { zaman: Date.now(), veri: j.data });
  return j.data;
}

const buyukHarf = s => String(s || '').toLocaleUpperCase('tr-TR');
function mkLigKimligi(id) {   // Maçkolik lig kimliğini kalıcı, negatif bir sayıya çevirir (ESPN kimlikleriyle çakışmaz)
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return -(h % 1_000_000_000 + 1);
}
function mkLig(c) {
  const ulke = c?.country?.name || '';
  const turkiye = ulke === 'Türkiye';
  const ad = c?.name || 'Maçkolik';
  const rozet = turkiye
    ? (/^(\d)\. Lig/.exec(ad)?.[1] ? 'TR' + /^(\d)/.exec(ad)[1] : /kupa/i.test(ad) ? 'TK' : 'TR')
    : (buyukHarf(ulke).replace(/[^A-ZÇĞİÖŞÜ]/g, '').slice(0, 3) || '⚽');
  return ligKaydet({
    id: mkLigKimligi(c?.id || ad),
    mk: c?.id || ad,
    grup: turkiye ? 'Türkiye (Maçkolik)' : 'Diğer ülkeler (Maçkolik)',
    kod: '',
    ad: turkiye ? `Türkiye ${ad}` : (ulke && !ad.includes(ulke) ? `${ulke} ${ad}` : ad),
    kanal: null, dijital: null,
    // Profesyonel Türk ligleri açık başlar; amatör/gençlik ligleri ve diğer ülkeler Ayarlar'dan açılabilir
    gizli: !turkiye || /amat[öo]r|\bU\d{2}\b|PAF|gen[çc]|b[öo]lgesel|rezerv|profesyonelli[ğg]e ge[çc]i[şs]/i.test(ad),
    sira: turkiye ? 0.5 : 9000,         // Türk ligleri Süper Lig'in hemen ardından
    rozet, renk: turkiye ? '#e30a17' : '#475569',
  });
}

const DEVRE_BASI = { 1: 0, 2: 45, 3: 90, 4: 105 };
const DEVRE_SONU = { 1: 45, 2: 90, 3: 105, 4: 120 };
function mkDurum(m, simdi = Date.now()) {
  const alt = String(m.substate || '');
  if (/postpon|cancel|abandon|suspend/i.test(alt)) {
    const etiket = /postpon/i.test(alt) ? 'Ertelendi' : /cancel/i.test(alt) ? 'İptal' : /abandon/i.test(alt) ? 'Yarıda kaldı' : 'Durduruldu';
    return { tip: 'iptal', etiket };
  }
  if (m.state === 'live') {
    if (m.status === 'minutes' && m.periodStart && DEVRE_BASI[m.periodId] != null) {
      const dk = DEVRE_BASI[m.periodId] + Math.max(1, Math.ceil((simdi - m.periodStart) / 60_000));
      const sinir = DEVRE_SONU[m.periodId];
      return { tip: 'canli', etiket: dk > sinir ? `${sinir}+` : `${dk}'` };
    }
    return { tip: 'canli', etiket: m.statusBoxContent || 'Canlı' };
  }
  if (m.state === 'post') return { tip: 'bitti', etiket: m.statusBoxContent || 'MS' };
  return { tip: 'once', etiket: '' };
}

function mkTakim(t, skor, pen) {
  return {
    id: 'mk-' + (t?.id || ''),
    ad: t?.name || '?',
    kisa: t?.name || '?',
    logo: t?.id ? `https://file.mackolikfeeds.com/teams/${t.id}` : '',
    skor: skor ?? '',
    penalti: pen ?? null,
  };
}

/** Maçkolik maçını uygulamanın maç yapısına çevirir */
export function mkMacCevir(m, ligler = {}, simdi = Date.now()) {
  if (!m?.mstUtc || !m.homeTeam || !m.awayTeam) return null;
  const tarih = new Date(m.mstUtc);
  const lig = mkLig(ligler[m.competitionId] || { id: m.competitionId });
  const sk = m.score || {};
  return {
    id: 'mk-' + m.id,
    tarih: tarih.toISOString(),
    gun: trGun(tarih),
    saat: saatBicim.format(tarih),
    lig, kanal: lig.kanal, dijital: lig.dijital,
    ev: mkTakim(m.homeTeam, sk.home, sk.pen?.home),
    dep: mkTakim(m.awayTeam, sk.away, sk.pen?.away),
    durum: mkDurum(m, simdi),
    olaylar: [],
    stad: '',
    kaynak: 'mackolik',
  };
}

// ---------- İki kaynağın maçlarını eşleştirme ----------
const ANLAMSIZ = new Set(['fc', 'cf', 'sc', 'ac', 'as', 'sk', 'fk', 'jk', 'club', 'de', 'cd', 'ud', 'the', 'afc', 'united', 'city', 'utd', 'sv', 'spor', 'kulubu', 'calcio', 'ss', 'us', 'cp', 'sd', 'rc', 'if', 'bk', 'ik']);
const kelimeler = ad => adNormalize(ad).split(' ').filter(k => k.length >= 2 && !ANLAMSIZ.has(k));
/** İki takım adı aynı takımı gösteriyor mu? ("Man Utd" ~ "Manchester United", "Inter" ~ "Internazionale") */
export function takimBenzer(a, b) {
  const x = adNormalize(a), y = adNormalize(b);
  if (!x || !y) return false;
  if (x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ')) return true;
  // Kısaltma: "QPR" ~ "Queens Park Rangers", "PSG" ~ "Paris Saint Germain"
  const bas = t => t.split(' ').map(k => k[0]).join('');
  if ((!x.includes(' ') && x.length >= 2 && x.length <= 4 && bas(y) === x) || (!y.includes(' ') && y.length >= 2 && y.length <= 4 && bas(x) === y)) return true;
  const kx = kelimeler(a), ky = kelimeler(b);
  return kx.some(p => ky.some(q => p === q || (Math.min(p.length, q.length) >= 3 && (p.startsWith(q) || q.startsWith(p)))));
}
const SIRA = { once: 0, canli: 1, bitti: 2, iptal: 2 };
const golToplami = m => (Number(m.ev.skor) || 0) + (Number(m.dep.skor) || 0);

/** ESPN maçına aynı karşılaşmanın Maçkolik kaydından eksik bilgiyi ekler (ESPN'in lig ve kanal bilgisi korunur) */
function birlestir(espn, mk) {
  const sonuc = { ...espn, kaynak: 'espn+mackolik' };
  const mkIleride = SIRA[mk.durum.tip] > SIRA[espn.durum.tip]
    || (espn.durum.tip === 'canli' && mk.durum.tip === 'canli' && golToplami(mk) > golToplami(espn));
  if (mkIleride) {
    sonuc.durum = mk.durum;
    sonuc.ev = { ...espn.ev, skor: mk.ev.skor, penalti: mk.ev.penalti ?? espn.ev.penalti };
    sonuc.dep = { ...espn.dep, skor: mk.dep.skor, penalti: mk.dep.penalti ?? espn.dep.penalti };
  }
  // Maçkolik takım kimlikleri saklanır: arka plan gol bildirimi favori takımı bu kimlikle izler
  sonuc.ev = { ...sonuc.ev, mkId: mk.ev.id.replace(/^mk-/, '') };
  sonuc.dep = { ...sonuc.dep, mkId: mk.dep.id.replace(/^mk-/, '') };
  return sonuc;
}

/**
 * Maçkolik maçlarını ESPN listesine katar: eşleşenler birleştirilir, yalnızca Maçkolik'te olanlar eklenir.
 * Eşleşme: başlama saati en fazla 15 dk farklı ve ev sahibi ile deplasman takımları benzer.
 */
export function kaynaklariBirlestir(espnListe, mkListe) {
  const sonuc = new Map(espnListe.map(m => [m.id, m]));
  const kullanilan = new Set();
  for (const mk of mkListe) {
    const t = Date.parse(mk.tarih);
    const aday = espnListe.find(e => !kullanilan.has(e.id) && Math.abs(Date.parse(e.tarih) - t) <= 15 * 60_000
      && takimBenzer(e.ev.ad, mk.ev.ad) && takimBenzer(e.dep.ad, mk.dep.ad));
    if (aday) { kullanilan.add(aday.id); sonuc.set(aday.id, birlestir(aday, mk)); }
    else sonuc.set(mk.id, mk);
  }
  return [...sonuc.values()];
}

/**
 * Verilen Türkiye günlerinin ('YYYY-MM-DD') maçlarını getirir.
 * ESPN günleri ABD saatine göre böldüğü için her günün bir öncesi de çekilir.
 * Maçkolik kullanılabiliyorsa (Node, Android, masaüstü) onun maçları da katılır.
 */
export async function maclariGetir(gunler, { mackolik = mackolikKullanilabilir() } = {}) {
  const istenen = new Set(gunler);
  const espnGunleri = new Set();
  for (const g of gunler) { espnGunleri.add(g); espnGunleri.add(gunEkle(g, -1)); }
  const espnListe = [...espnGunleri];
  // Bir günün isteği başarısız olsa bile diğer günler gösterilir
  const [sonuclar, mkSonuclar] = await Promise.all([
    Promise.allSettled(espnListe.map(g => getir(`${KAYNAK}?dates=${g.replace(/-/g, '')}`))),
    mackolik ? Promise.allSettled(gunler.map(mackolikGunu)) : Promise.resolve([]),
  ]);
  const basarisiz = espnListe.filter((_, i) => sonuclar[i].status === 'rejected');
  const mkGelen = new Set(gunler.filter((_, i) => mkSonuclar[i]?.status === 'fulfilled'));
  // İki kaynak da hiç veri vermediyse hata fırlatılır
  if (basarisiz.length === espnListe.length && !mkGelen.size) throw sonuclar[0].reason;
  // ESPN günü D, Türkiye'nin D ve D+1 günlerini etkiler; Maçkolik o günü verdiyse liste yine tamdır
  const eksik = new Set();
  for (const g of basarisiz) for (const t of [g, gunEkle(g, 1)]) if (istenen.has(t) && !mkGelen.has(t)) eksik.add(t);
  const gorulen = new Map();
  for (const s of sonuclar) for (const e of (s.status === 'fulfilled' && s.value.events) || []) {
    if (gorulen.has(e.id)) continue;
    const m = macCevir(e);
    if (m && istenen.has(m.gun)) gorulen.set(e.id, m);
  }
  const mkMaclar = [];
  const simdi = Date.now();
  for (const s of mkSonuclar) if (s.status === 'fulfilled') {
    for (const m of Object.values(s.value.matches || {})) {
      const c = mkMacCevir(m, s.value.competitions || {}, simdi);
      if (c && istenen.has(c.gun)) mkMaclar.push(c);
    }
  }
  const liste = kaynaklariBirlestir([...gorulen.values()], mkMaclar).sort((a, b) =>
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
