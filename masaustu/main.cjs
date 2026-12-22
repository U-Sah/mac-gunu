// Maç Günü — Windows masaüstü uygulaması (Electron).
// Derlenmiş web sürümünü (web/) güvenli bir "app://" adresinden açar; maç verisi yine ESPN'den gelir.
const { app, BrowserWindow, protocol, net, shell, Menu, session } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

protocol.registerSchemesAsPrivileged([{
  scheme: 'app',
  privileges: { standard: true, secure: true, supportFetchAPI: true, allowServiceWorkers: true, corsEnabled: true },
}]);

// ESPN, tarayıcı kimliğinde "Electron" geçen istekleri reddediyor (403): standart Chrome kimliği kullan
// (AppleWebKit, Chrome ve Safari dışındaki "Ad/sürüm" parçaları — Electron/xx, MaçGünü/1.0.0 — çıkarılır)
app.userAgentFallback = app.userAgentFallback.replace(/\s(?!(?:AppleWebKit|Chrome|Safari)\/)[^\s()]+\/[\d.]+(?=\s|$)/g, '');

const KOK = path.join(__dirname, 'web');
const ADRES = 'app://mac-gunu/';

if (!app.requestSingleInstanceLock()) app.quit();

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
