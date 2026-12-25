// Takip edilen ligler ve Türkiye'deki yayıncıları (2026-27 sezonu).
// Kanal bilgisini buradan düzenleyebilirsin:
//   kanal          ana yayın (null ise "Kanal bilinmiyor" yazar)
//   dijital        internetten izleme seçeneği
//   sadeceTurkiye  true ise kanal yalnızca Türkiye'nin oynadığı maçlarda gösterilir (milli maçlar)
//   gizli          true ise lig başlangıçta kapalıdır; Ayarlar'dan açılabilir (mailde de yer almaz)
// Yayında (npm run derle) dosya adları otomatik değişir, telefonlar yeni sürümü hemen alır; ?v=4 yalnızca yerel geliştirme içindir.
// id: ESPN lig kimliği (değiştirme). Listede gösterim sırası, dizideki sıradır.

// Bayrak yerine gösterilen kısa rozet ve rengi (Windows bayrak emojisi göstermiyor)
const ROZET = {
  'tur.1': ['TR', '#e30a17'],
  'uefa.champions': ['ŞL', '#1d3b8f'], 'uefa.europa': ['AL', '#e5631c'], 'uefa.europa.conf': ['KL', '#16a34a'],
  'uefa.champions_qual': ['ŞLE', '#1d3b8f'], 'uefa.europa_qual': ['ALE', '#e5631c'], 'uefa.europa.conf_qual': ['KLE', '#16a34a'],
  'uefa.super_cup': ['USK', '#1d3b8f'],
  'uefa.nations': ['UL', '#b91c1c'], 'uefa.euroq': ['EE', '#b91c1c'], 'fifa.worldq.uefa': ['DKE', '#b91c1c'], 'fifa.friendly': ['HZ', '#b91c1c'],
  'eng.1': ['ENG', '#5b2a86'], 'esp.1': ['ESP', '#d97706'], 'ita.1': ['ITA', '#0b5bd3'], 'ger.1': ['GER', '#d20515'], 'fra.1': ['FRA', '#1e3a8a'],
  'ned.1': ['NED', '#ea580c'], 'por.1': ['POR', '#047857'], 'sco.1': ['SCO', '#1e40af'], 'bel.1': ['BEL', '#a16207'],
  'gre.1': ['GRE', '#0369a1'], 'aut.1': ['AUT', '#be123c'], 'den.1': ['DEN', '#c2410c'],
  'eng.2': ['ENG2', '#6b21a8'], 'ger.2': ['GER2', '#991b1b'],
  'eng.fa': ['FA', '#c8102e'], 'eng.league_cup': ['EFL', '#059669'], 'esp.copa_del_rey': ['KK', '#aa151b'],
  'ita.coppa_italia': ['İK', '#15803d'], 'ger.dfb_pokal': ['DFB', '#7f1d1d'], 'fra.coupe_de_france': ['FK', '#1e3a8a'],
  'por.taca.portugal': ['PK', '#047857'], 'ned.cup': ['HK', '#ea580c'],
  'esp.super_cup': ['ESK', '#d97706'], 'ita.super_cup': ['ISK', '#0b5bd3'], 'fra.super_cup': ['FSK', '#1e3a8a'],
  'ger.super_cup': ['GSK', '#d20515'], 'eng.charity': ['CS', '#5b2a86'],
  'ksa.1': ['KSA', '#0b7a3b'], 'ksa.kings.cup': ['KSAK', '#0b7a3b'], 'usa.1': ['MLS', '#1f2937'],
  'bra.1': ['BRA', '#15803d'], 'arg.1': ['ARG', '#0284c7'], 'mex.1': ['MEX', '#166534'], 'jpn.1': ['JPN', '#b91c1c'],
  'afc.asian.cup': ['AK', '#0f766e'], 'afc.champions': ['AŞL', '#0f766e'], 'caf.nations': ['AUK', '#a16207'],
  'conmebol.libertadores': ['LIB', '#a16207'], 'fifa.intercontinental_cup': ['KTK', '#334155'], 'fifa.cwc': ['DKK', '#334155'],
};

import { DIGER_LIGLER } from './espn-ligler.js?v=4';

const L = (grup, liste) => liste.map(l => ({ grup, ...l }));
export const LIGLER = [
  ...L('Türkiye ve Avrupa kupaları', [
    { id: 3946,  kod: 'tur.1',                 ad: 'Trendyol Süper Lig',        kanal: 'beIN Sports',        dijital: 'beIN Connect · TOD' },
    { id: 775,   kod: 'uefa.champions',        ad: 'Şampiyonlar Ligi',          kanal: 'TRT 1 / tabii Spor', dijital: 'tabii' },
    { id: 776,   kod: 'uefa.europa',           ad: 'Avrupa Ligi',               kanal: 'TRT / tabii Spor',   dijital: 'tabii' },
    { id: 20296, kod: 'uefa.europa.conf',      ad: 'Konferans Ligi',            kanal: 'TRT / tabii Spor',   dijital: 'tabii' },
    { id: 19874, kod: 'uefa.champions_qual',   ad: 'Şampiyonlar Ligi Elemeleri', kanal: 'TRT / tabii Spor',  dijital: 'tabii' },
    { id: 19887, kod: 'uefa.europa_qual',      ad: 'Avrupa Ligi Elemeleri',     kanal: 'TRT / tabii Spor',   dijital: 'tabii' },
    { id: 20221, kod: 'uefa.europa.conf_qual', ad: 'Konferans Ligi Elemeleri',  kanal: 'TRT / tabii Spor',   dijital: 'tabii' },
    { id: 5462,  kod: 'uefa.super_cup',        ad: 'UEFA Süper Kupa',           kanal: 'TRT / tabii Spor',   dijital: 'tabii' },
  ]),
  ...L('Milli takımlar', [
    { id: 2395,  kod: 'uefa.nations',     ad: 'UEFA Uluslar Ligi',       kanal: 'ATV / A Spor', dijital: 'atv.com.tr', sadeceTurkiye: true },
    { id: 3947,  kod: 'uefa.euroq',       ad: 'EURO 2028 Elemeleri',     kanal: 'ATV / A Spor', dijital: 'atv.com.tr', sadeceTurkiye: true },
    { id: 786,   kod: 'fifa.worldq.uefa', ad: 'Dünya Kupası Elemeleri',  kanal: 'ATV / A Spor', dijital: 'atv.com.tr', sadeceTurkiye: true },
    { id: 3922,  kod: 'fifa.friendly',    ad: 'Milli Hazırlık Maçları',  kanal: 'ATV / A Spor', dijital: 'atv.com.tr', sadeceTurkiye: true },
  ]),
  ...L('Büyük ligler', [
    { id: 700,   kod: 'eng.1', ad: 'Premier Lig',   kanal: 'beIN Sports', dijital: 'beIN Connect · TOD' },
    { id: 740,   kod: 'esp.1', ad: 'LaLiga',        kanal: 'S Sport',     dijital: 'S Sport Plus' },
    { id: 730,   kod: 'ita.1', ad: 'Serie A',       kanal: 'S Sport',     dijital: 'S Sport Plus' },
    { id: 720,   kod: 'ger.1', ad: 'Bundesliga',    kanal: 'S Sport',     dijital: 'S Sport Plus' },
    { id: 710,   kod: 'fra.1', ad: 'Ligue 1',       kanal: 'beIN Sports', dijital: 'beIN Connect · TOD' },
  ]),
  ...L('Diğer Avrupa ligleri', [
    { id: 725,   kod: 'ned.1', ad: 'Eredivisie',          kanal: 'HT Spor / S Sport', dijital: 'S Sport Plus' },
    { id: 715,   kod: 'por.1', ad: 'Portekiz Ligi',       kanal: 'beIN Sports',       dijital: 'beIN Connect · TOD' },
    { id: 735,   kod: 'sco.1', ad: 'İskoçya Premiership', kanal: 'S Sport',           dijital: 'S Sport Plus' },
    { id: 3901,  kod: 'bel.1', ad: 'Belçika Pro Lig',     kanal: 'S Sport Plus',      dijital: 'S Sport Plus' },
    { id: 3914,  kod: 'eng.2', ad: 'İngiltere Championship', kanal: 'S Sport Plus', dijital: 'S Sport Plus' },
    { id: 3927,  kod: 'ger.2', ad: 'Almanya 2. Bundesliga',  kanal: 'S Sport / S Sport Plus', dijital: 'S Sport Plus' },
    { id: 3955,  kod: 'gre.1', ad: 'Yunanistan Süper Lig',   kanal: null, dijital: null },
    { id: 3907,  kod: 'aut.1', ad: 'Avusturya Bundesliga',   kanal: null, dijital: null, gizli: true },
    { id: 3913,  kod: 'den.1', ad: 'Danimarka Süper Lig',    kanal: null, dijital: null, gizli: true },
  ]),
  ...L('Kupalar ve süper kupalar', [
    { id: 3918,  kod: 'eng.fa',              ad: 'FA Cup',                 kanal: 'TRT Spor', dijital: 'tabii' },
    { id: 3920,  kod: 'eng.league_cup',      ad: 'Carabao Cup',            kanal: 'beIN Sports / S Sport Plus', dijital: null },
    { id: 3951,  kod: 'esp.copa_del_rey',    ad: 'İspanya Kral Kupası',    kanal: 'HT Spor',  dijital: null },
    { id: 3956,  kod: 'ita.coppa_italia',    ad: 'İtalya Kupası',          kanal: 'TRT Spor', dijital: 'tabii' },
    { id: 3954,  kod: 'ger.dfb_pokal',       ad: 'Almanya Kupası',         kanal: 'S Sport Plus', dijital: 'S Sport Plus' },
    { id: 3952,  kod: 'fra.coupe_de_france', ad: 'Fransa Kupası',          kanal: 'beIN Sports', dijital: 'beIN Connect · TOD' },
    { id: 20922, kod: 'por.taca.portugal',   ad: 'Portekiz Kupası',        kanal: null,       dijital: null },
    { id: 3957,  kod: 'ned.cup',             ad: 'Hollanda Kupası',        kanal: null,       dijital: null },
    { id: 8102,  kod: 'esp.super_cup',       ad: 'İspanya Süper Kupası',   kanal: 'HT Spor (şifresiz)', dijital: null },
    { id: 8103,  kod: 'ita.super_cup',       ad: 'İtalya Süper Kupası',    kanal: 'S Sport Plus', dijital: 'S Sport Plus' },
    { id: 8357,  kod: 'fra.super_cup',       ad: 'Fransa Süper Kupası',    kanal: null,       dijital: null },
    { id: 8101,  kod: 'ger.super_cup',       ad: 'Almanya Süper Kupası',   kanal: null,       dijital: null },
    { id: 5329,  kod: 'eng.charity',         ad: 'Community Shield',       kanal: null,       dijital: null },
  ]),
  ...L('Dünya', [
    { id: 21231, kod: 'ksa.1',                 ad: 'Suudi Pro Lig',          kanal: 'HT Spor / S Sport', dijital: 'S Sport Plus' },
    { id: 22057, kod: 'ksa.kings.cup',         ad: 'Suudi Kral Kupası',      kanal: null,               dijital: null },
    { id: 770,   kod: 'usa.1',                 ad: 'MLS',                    kanal: 'S Sport Plus',     dijital: 'S Sport Plus' },
    { id: 630,   kod: 'bra.1',                 ad: 'Brezilya Serie A',       kanal: 'D-Smart / S Sport Plus', dijital: 'D-Smart GO' },
    { id: 745,   kod: 'arg.1',                 ad: 'Arjantin Ligi',          kanal: 'D-Smart / S Sport Plus', dijital: 'D-Smart GO' },
    { id: 20219, kod: 'afc.asian.cup',         ad: 'Asya Kupası',            kanal: 'D-Smart',          dijital: 'D-Smart GO' },
    { id: 3902,  kod: 'afc.champions',         ad: 'Asya Şampiyonlar Ligi',  kanal: 'D-Smart',          dijital: 'D-Smart GO' },
    { id: 3908,  kod: 'caf.nations',           ad: 'Afrika Uluslar Kupası',  kanal: null,               dijital: null },
    { id: 783,   kod: 'conmebol.libertadores', ad: 'Copa Libertadores',      kanal: 'S Sport / S Sport Plus', dijital: 'S Sport Plus' },
    { id: 22902, kod: 'fifa.intercontinental_cup', ad: 'FIFA Kıtalararası Kupa', kanal: null,           dijital: null },
    { id: 5501,  kod: 'fifa.cwc',              ad: 'FIFA Kulüpler Dünya Kupası', kanal: null,           dijital: null },
    { id: 760,   kod: 'mex.1',                 ad: 'Meksika Liga MX',        kanal: null,               dijital: null, gizli: true },
    { id: 750,   kod: 'jpn.1',                 ad: 'Japonya J.League',       kanal: null,               dijital: null, gizli: true },
  ]),
  // ESPN'deki diğer tüm ligler: yayıncısı bilinmiyor ama maçları listede görünür
  ...DIGER_LIGLER.filter(d => !d[3]).map(([id, kod, ad]) => ({ grup: 'Diğer ligler ve kupalar', id, kod, ad, kanal: null, dijital: null, diger: true })),
  ...DIGER_LIGLER.filter(d => d[3]).map(([id, kod, ad]) => ({ grup: 'Kadın, genç ve hazırlık maçları', id, kod, ad, kanal: null, dijital: null, diger: true })),
].map((l, i) => ({ ...l, sira: i, rozet: ROZET[l.kod]?.[0] || (l.diger && l.kod ? l.kod.split('.')[0].toUpperCase().slice(0, 4) : '⚽'), renk: ROZET[l.kod]?.[1] || '#334155' }));

const ID_INDEKS = new Map(LIGLER.map(l => [l.id, l]));
// ESPN yeni bir lig eklerse o maçlar da kaybolmasın
export const ligBul = id => {
  id = Number(id);
  if (!id) return null;
  if (!ID_INDEKS.has(id)) ID_INDEKS.set(id, { grup: 'Diğer ligler ve kupalar', id, kod: '', ad: 'Diğer maçlar', kanal: null, dijital: null, diger: true, sira: 9999, rozet: '⚽', renk: '#334155' });
  return ID_INDEKS.get(id);
};
export const LIG_GRUPLARI = [...new Set(LIGLER.map(l => l.grup))];

/** Maçkolik gibi ek kaynaklardan gelen ligleri kaydeder (aynı kimlik varsa günceller) ve döndürür */
export function ligKaydet(lig) {
  ID_INDEKS.set(lig.id, { ...ID_INDEKS.get(lig.id), ...lig });
  return ID_INDEKS.get(lig.id);
}
/** Şimdiye kadar görülen Maçkolik ligleri (Ayarlar için) */
export const mackolikLigleri = () => [...ID_INDEKS.values()].filter(l => l.mk).sort((a, b) => a.sira - b.sira || a.ad.localeCompare(b.ad, 'tr'));

// Uygulamada tek tıkla eklenebilecek takımlar
export const POPULER_TAKIMLAR = ['Galatasaray', 'Fenerbahçe', 'Beşiktaş', 'Trabzonspor', 'Türkiye'];
