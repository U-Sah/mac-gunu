// Maç Günü — Windows masaüstü uygulaması (Electron).
// Derlenmiş web sürümünü (web/) güvenli bir "app://" adresinden açar; maç verisi yine ESPN'den gelir.
const { app, BrowserWindow, protocol, net, shell, Menu, session, Tray, Notification, ipcMain, nativeImage } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
const { GolNobetcisi } = require('./nobetci.cjs');

protocol.registerSchemesAsPrivileged([{
  scheme: 'app',
  privileges: { standard: true, secure: true, supportFetchAPI: true, allowServiceWorkers: true, corsEnabled: true },
}]);

// Genel tarayıcı kimliği: "Electron/xx" ve "MaçGünü/x" parçaları çıkarılır (logo sunucuları vb. için standart Chrome)
app.userAgentFallback = app.userAgentFallback.replace(/\s(?!(?:AppleWebKit|Chrome|Safari)\/)[^\s()]+\/[\d.]+(?=\s|$)/g, '');
// ESPN (Akamai) ise uygulama normal açıldığında "Chrome" kimliğiyle gelen istekleri bot sayıp 403 ile reddediyor.
// Bu yüzden ESPN isteklerinde uygulama kendini açıkça tanıtır ve tarayıcıya özgü başlıklar gönderilmez.
const ESPN_KIMLIK = `MacGunu/${app.getVersion()} (Windows; masaustu uygulamasi)`;

const KOK = path.join(__dirname, 'web');
const ADRES = 'app://mac-gunu/';

if (!app.requestSingleInstanceLock()) app.quit();
app.setAppUserModelId('io.github.usah.macgunu');   // Windows bildirimleri uygulama adıyla görünsün
// Windows açılışında "--arka-plan" ile başlatılırsa pencere açılmaz, yalnızca tepside gol nöbeti tutulur
const ARKA_PLANDA_BASLA = process.argv.includes('--arka-plan');
let cikiliyor = false;

// Tanı günlüğü: %APPDATA%\Maç Günü\gunluk.txt (ESPN istek sonuçları ve sayfa hataları)
let gunlukYolu = null;
function gunluk(metin) {
  try {
    gunlukYolu ??= path.join(app.getPath('userData'), 'gunluk.txt');
    fs.appendFileSync(gunlukYolu, `${new Date().toISOString()} ${metin}\n`);
  } catch {}
}

let pencere = null;
function pencereAc() {
  pencere = new BrowserWindow({
    width: 1280, height: 860, minWidth: 360, minHeight: 560,
    backgroundColor: '#0a110e', title: 'Maç Günü', show: false, autoHideMenuBar: true,
    icon: path.join(KOK, 'ikon-512.png'),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, spellcheck: false, preload: path.join(__dirname, 'preload.cjs') },
  });
  pencere.once('ready-to-show', () => pencere.show());
  // Uygulama dışına gidecek bağlantılar varsayılan tarayıcıda açılır
  pencere.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  pencere.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ADRES)) e.preventDefault(); });
  // F5 / Ctrl+R yenile, Ctrl+Shift+I geliştirici araçları
  pencere.webContents.on('before-input-event', (e, g) => {
    if (g.type !== 'keyDown') return;
    if (g.key === 'F5' || (g.control && g.key.toLowerCase() === 'r')) { pencere.webContents.reload(); e.preventDefault(); }
    if (g.control && g.shift && g.key.toLowerCase() === 'i') pencere.webContents.toggleDevTools();
  });
  pencere.webContents.on('console-message', (e) => { if (e.level === 'warning' || e.level === 'error') gunluk(`SAYFA ${e.level}: ${e.message}`); });
  pencere.webContents.on('render-process-gone', (_e, d) => gunluk(`SAYFA ÇÖKTÜ: ${d.reason}`));
  pencere.loadURL(ADRES + 'index.html#bugun');
  // Gol bildirimi açıksa pencereyi kapatmak uygulamayı kapatmaz: tepsiye iner, nöbet sürer
  pencere.on('close', e => {
    if (cikiliyor || !golAyar.acik) return;
    e.preventDefault();
    pencere.hide();
    if (!golAyar.tepsiBilgisi) {
      golAyar.tepsiBilgisi = true; golAyarKaydet();
      bildir('Maç Günü arka planda çalışıyor', 'Favori takımın gol atınca bildirim gelecek. Tamamen kapatmak için saat yanındaki simgeye sağ tıklayıp Çıkış\'ı seç.');
    }
  });
  pencere.on('closed', () => { pencere = null; });
}
function pencereGoster() {
  if (!pencere) return pencereAc();
  if (pencere.isMinimized()) pencere.restore();
  pencere.show();
  pencere.focus();
}

// ---------- Arka plan gol bildirimi ----------
const veriYolu = ad => path.join(app.getPath('userData'), ad);
const jsonOku = (ad, varsayilan) => { try { return JSON.parse(fs.readFileSync(veriYolu(ad), 'utf8')); } catch { return varsayilan; } };
const jsonYaz = (ad, deger) => { try { fs.writeFileSync(veriYolu(ad), JSON.stringify(deger)); } catch (h) { gunluk('KAYIT HATA ' + h.message); } };
let golAyar = { acik: false, favoriler: [], takimlar: [], tepsiBilgisi: false };
const golAyarKaydet = () => jsonYaz('gol-ayar.json', golAyar);
const acikBildirimler = new Set();   // gösterilen bildirimler çöpe gitmesin (tıklama olayı için)
function bildir(baslik, govde) {
  if (!Notification.isSupported()) return gunluk('BILDIRIM desteklenmiyor');
  const n = new Notification({ title: baslik, body: govde, icon: path.join(KOK, 'ikon-192.png') });
  acikBildirimler.add(n);
  const birak = () => acikBildirimler.delete(n);
  n.on('click', () => { birak(); pencereGoster(); });
  n.on('close', birak);
  n.on('failed', (_e, h) => { birak(); gunluk('BILDIRIM HATA ' + h); });
  n.show();
}
let nobetci = null;
let tepsi = null;
function tepsiGuncelle() {
  if (golAyar.acik && !tepsi) {
    tepsi = new Tray(nativeImage.createFromPath(path.join(KOK, 'ikon-192.png')).resize({ width: 16, height: 16 }));
    tepsi.setToolTip('Maç Günü · favori takım gol bildirimi açık');
    tepsi.setContextMenu(Menu.buildFromTemplate([
      { label: 'Maç Günü\'nü aç', click: pencereGoster },
      { label: 'Gol bildirimi açık · favori maçlar izleniyor', enabled: false },
      { type: 'separator' },
      { label: 'Çıkış', click: () => { cikiliyor = true; app.quit(); } },
    ]));
    tepsi.on('click', pencereGoster);
  } else if (!golAyar.acik && tepsi) {
    tepsi.destroy(); tepsi = null;
  }
}
function girisAyari() {
  if (!app.isPackaged) return;
  // Taşınabilir sürümde asıl .exe yolu PORTABLE_EXECUTABLE_FILE'dadır (çalışan kopya geçici klasördedir)
  const exe = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
  try { app.setLoginItemSettings({ openAtLogin: golAyar.acik, path: exe, args: ['--arka-plan'] }); } catch (h) { gunluk('GIRIS AYARI HATA ' + h.message); }
}
function golAyariUygula() {
  nobetci.ayarla(golAyar);
  tepsiGuncelle();
  girisAyari();
}
const metinListesi = (v, enFazla, desen) => (Array.isArray(v) ? v : [])
  .filter(x => typeof x === 'string' && x.length <= 80 && (!desen || desen.test(x))).slice(0, enFazla);
function golNobetiniKur() {
  golAyar = { ...golAyar, ...jsonOku('gol-ayar.json', {}) };
  nobetci = new GolNobetcisi({
    getir: async url => {
      const y = await net.fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
      if (!y.ok) throw new Error('HTTP ' + y.status);
      return y.json();
    },
    bildir: g => bildir(g.baslik, g.govde),
    kaydet: skorlar => jsonYaz('gol-skorlar.json', skorlar),
    gunluk,
    skorlar: jsonOku('gol-skorlar.json', {}),
  });
  ipcMain.handle('gol-ayarla', (e, a) => {
    if (!e.senderFrame?.url.startsWith(ADRES) || !a || typeof a !== 'object') return { acik: golAyar.acik };
    golAyar = {
      ...golAyar,
      acik: a.acik === true,
      favoriler: metinListesi(a.favoriler, 50),
      takimlar: metinListesi(a.takimlar, 200, /^[A-Za-z0-9_-]+$/),
    };
    golAyarKaydet();
    golAyariUygula();
    gunluk(`GOL AYARI acik=${golAyar.acik} favori=${golAyar.favoriler.length} takim=${golAyar.takimlar.length}`);
    return { acik: golAyar.acik };
  });
  ipcMain.handle('gol-deneme', e => {
    if (!e.senderFrame?.url.startsWith(ADRES)) return false;
    bildir('⚽ GOL! (deneme)', 'Bildirimler çalışıyor. Favori takımın gol atınca böyle bir bildirim gelecek.');
    return true;
  });
  golAyariUygula();
}

app.on('second-instance', () => pencereGoster());
app.on('before-quit', () => { cikiliyor = true; });

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  try { const yol = path.join(app.getPath('userData'), 'gunluk.txt'); if (fs.statSync(yol).size > 256 * 1024) fs.rmSync(yol); } catch {}
  gunluk(`--- Maç Günü ${app.getVersion()} açıldı · ${process.platform} ${require('node:os').release()} · UA: ${app.userAgentFallback}`);
  // Veri kaynakları: ESPN ve Maçkolik. (Electron her olay için tek dinleyici tutar: ikisi aynı süzgeçte.)
  const veri = { urls: ['https://site.api.espn.com/*', 'https://www.mackolik.com/perform/*'] };
  const kaynakAdi = url => (url.includes('mackolik') ? 'MACKOLIK' : 'ESPN');
  session.defaultSession.webRequest.onBeforeSendHeaders(veri, (d, cevap) => {
    const b = {};
    for (const [k, v] of Object.entries(d.requestHeaders)) if (!/^(sec-ch-ua|sec-fetch-|user-agent$)/i.test(k)) b[k] = v;
    b['User-Agent'] = ESPN_KIMLIK;
    cevap({ requestHeaders: b });
  });
  session.defaultSession.webRequest.onCompleted(veri, d => gunluk(`${kaynakAdi(d.url)} ${d.statusCode} ${d.statusCode === 200 ? d.url.slice(-14) : d.url}`));
  session.defaultSession.webRequest.onHeadersReceived(veri, (d, cevap) => {
    const b = d.responseHeaders || {};
    if (d.statusCode !== 200) {
      const al = k => (Object.entries(b).find(([x]) => x.toLowerCase() === k) || [, ['-']])[1][0];
      gunluk(`${kaynakAdi(d.url)} yanıtı ${d.statusCode} · sunucu: ${al('server')} · tür: ${al('content-type')} · ${d.url.slice(-14)}`);
    }
    // Maçkolik başka sitelere okuma izni (CORS) vermiyor; yalnızca bu uygulamanın kendi penceresi için izin eklenir
    if (d.url.startsWith('https://www.mackolik.com/') && !Object.keys(b).some(k => k.toLowerCase() === 'access-control-allow-origin')) {
      return cevap({ responseHeaders: { ...b, 'Access-Control-Allow-Origin': ['app://mac-gunu'] } });
    }
    cevap({});
  });
  session.defaultSession.webRequest.onErrorOccurred(veri, d => gunluk(`${kaynakAdi(d.url)} HATA ${d.error} ${d.url}`));
  session.defaultSession.resolveProxy('https://site.api.espn.com/').then(p => gunluk(`Vekil sunucu: ${p}`)).catch(() => {});
  protocol.handle('app', istek => {
    let yol = decodeURIComponent(new URL(istek.url).pathname);
    if (yol.endsWith('/')) yol += 'index.html';
    const dosya = path.normalize(path.join(KOK, yol));
    if (!dosya.startsWith(KOK + path.sep)) return new Response('Yasak', { status: 403 });
    return net.fetch(pathToFileURL(dosya).toString());
  });
  // Yalnızca gol bildirimi izni verilir; kamera, mikrofon, konum vb. reddedilir
  session.defaultSession.setPermissionRequestHandler((_wc, izin, cevap) => cevap(izin === 'notifications'));
  session.defaultSession.setPermissionCheckHandler((_wc, izin) => izin === 'notifications');
  golNobetiniKur();
  if (!(ARKA_PLANDA_BASLA && golAyar.acik)) pencereAc();
});

app.on('window-all-closed', () => { if (!golAyar.acik || cikiliyor) app.quit(); });
