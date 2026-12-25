// Sayfaya yalnızca arka plan gol bildirimi için iki dar işlev açılır (Node erişimi verilmez).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('macGunuMasaustu', {
  golAyarla: ayar => ipcRenderer.invoke('gol-ayarla', ayar),
  golDeneme: () => ipcRenderer.invoke('gol-deneme'),
});
