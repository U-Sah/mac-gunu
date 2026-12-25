// Maç Günü — Windows masaüstü uygulaması (Electron).
// Derlenmiş web sürümünü (web/) güvenli bir "app://" adresinden açar; maç verisi yine ESPN'den gelir.
const { app, BrowserWindow, protocol, net, shell, Menu, session } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');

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
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, spellcheck: false },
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
  pencere.on('closed', () => { pencere = null; });
}

app.on('second-instance', () => {
  if (!pencere) return;
  if (pencere.isMinimized()) pencere.restore();
  pencere.focus();
});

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
  pencereAc();
});

app.on('window-all-closed', () => app.quit());
