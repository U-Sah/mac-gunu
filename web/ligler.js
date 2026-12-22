// Takip edilen ligler ve Türkiye'deki yayıncıları (2026-27 sezonu).
// Kanal bilgisini buradan düzenleyebilirsin: `kanal` ana yayın, `dijital` internetten izleme seçeneği.
// `kanal: null` ise uygulama "Kanal bilinmiyor" yazar.
// id: ESPN lig kimliği (değiştirme). Listede gösterim sırası, dizideki sıradır.

// Uygulamada bayrak yerine gösterilen kısa rozet ve rengi (Windows bayrak emojisi göstermiyor)
const ROZET = {
  'tur.1': ['TR', '#e30a17'], 'uefa.champions': ['ŞL', '#1d3b8f'], 'uefa.europa': ['AL', '#e5631c'],
  'uefa.europa.conf': ['KL', '#16a34a'], 'uefa.super_cup': ['SK', '#1d3b8f'], 'uefa.nations': ['UL', '#475569'],
  'fifa.worldq.uefa': ['DK', '#7c3aed'], 'fifa.friendly': ['HM', '#475569'], 'eng.1': ['ENG', '#5b2a86'],
  'esp.1': ['ESP', '#d97706'], 'ita.1': ['ITA', '#0b5bd3'], 'ger.1': ['GER', '#d20515'], 'fra.1': ['FRA', '#1e3a8a'],
  'ned.1': ['NED', '#ea580c'], 'por.1': ['POR', '#047857'], 'ksa.1': ['KSA', '#0b7a3b'], 'eng.fa': ['FA', '#c8102e'],
  'eng.league_cup': ['EFL', '#059669'], 'esp.copa_del_rey': ['KK', '#aa151b'], 'ita.coppa_italia': ['İK', '#15803d'],
};

export const LIGLER = [
  { id: 3946,  kod: 'tur.1',            ad: 'Trendyol Süper Lig',     bayrak: '🇹🇷', kanal: 'beIN Sports',        dijital: 'beIN Connect · TOD' },
  { id: 775,   kod: 'uefa.champions',   ad: 'Şampiyonlar Ligi',       bayrak: '🇪🇺', kanal: 'TRT 1 / tabii Spor',  dijital: 'tabii' },
  { id: 776,   kod: 'uefa.europa',      ad: 'Avrupa Ligi',            bayrak: '🇪🇺', kanal: 'TRT / tabii Spor',    dijital: 'tabii' },
  { id: 20296, kod: 'uefa.europa.conf', ad: 'Konferans Ligi',         bayrak: '🇪🇺', kanal: 'TRT / tabii Spor',    dijital: 'tabii' },
  { id: 5462,  kod: 'uefa.super_cup',   ad: 'UEFA Süper Kupa',        bayrak: '🇪🇺', kanal: 'TRT / tabii Spor',    dijital: 'tabii' },
  { id: 2395,  kod: 'uefa.nations',     ad: 'UEFA Uluslar Ligi',      bayrak: '🌍', kanal: null,                  dijital: null },
  { id: 786,   kod: 'fifa.worldq.uefa', ad: 'Dünya Kupası Elemeleri', bayrak: '🌍', kanal: null,                  dijital: null },
  { id: 3922,  kod: 'fifa.friendly',    ad: 'Milli Hazırlık Maçları', bayrak: '🌍', kanal: null,                  dijital: null },
  { id: 700,   kod: 'eng.1',            ad: 'Premier Lig',            bayrak: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', kanal: 'beIN Sports',        dijital: 'beIN Connect · TOD' },
  { id: 740,   kod: 'esp.1',            ad: 'LaLiga',                 bayrak: '🇪🇸', kanal: 'S Sport',            dijital: 'S Sport Plus' },
  { id: 730,   kod: 'ita.1',            ad: 'Serie A',                bayrak: '🇮🇹', kanal: 'S Sport',            dijital: 'S Sport Plus' },
  { id: 720,   kod: 'ger.1',            ad: 'Bundesliga',             bayrak: '🇩🇪', kanal: 'S Sport',            dijital: 'S Sport Plus' },
  { id: 710,   kod: 'fra.1',            ad: 'Ligue 1',                bayrak: '🇫🇷', kanal: 'beIN Sports',        dijital: 'beIN Connect · TOD' },
  { id: 725,   kod: 'ned.1',            ad: 'Eredivisie',             bayrak: '🇳🇱', kanal: 'HT Spor / S Sport',  dijital: 'S Sport Plus' },
  { id: 715,   kod: 'por.1',            ad: 'Portekiz Ligi',          bayrak: '🇵🇹', kanal: 'beIN Sports',        dijital: 'beIN Connect · TOD' },
  { id: 21231, kod: 'ksa.1',            ad: 'Suudi Pro Lig',          bayrak: '🇸🇦', kanal: 'HT Spor / S Sport',  dijital: 'S Sport Plus' },
  { id: 3918,  kod: 'eng.fa',           ad: 'FA Cup',                 bayrak: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', kanal: 'TRT Spor',           dijital: 'tabii' },
  { id: 3920,  kod: 'eng.league_cup',   ad: 'Carabao Cup',            bayrak: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', kanal: null,                 dijital: null },
  { id: 3951,  kod: 'esp.copa_del_rey', ad: 'İspanya Kral Kupası',    bayrak: '🇪🇸', kanal: 'HT Spor',            dijital: null },
  { id: 3956,  kod: 'ita.coppa_italia', ad: 'İtalya Kupası',          bayrak: '🇮🇹', kanal: 'TRT Spor',           dijital: 'tabii' },
].map((l, i) => ({ ...l, sira: i, rozet: ROZET[l.kod]?.[0] || '⚽', renk: ROZET[l.kod]?.[1] || '#334155' }));

const ID_INDEKS = new Map(LIGLER.map(l => [l.id, l]));
export const ligBul = id => ID_INDEKS.get(Number(id)) || null;

// Uygulamada tek tıkla eklenebilecek takımlar
export const POPULER_TAKIMLAR = ['Galatasaray', 'Fenerbahçe', 'Beşiktaş', 'Trabzonspor', 'Türkiye'];
