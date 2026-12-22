// Uygulamayı bilgisayarda denemek için küçük yerel sunucu: node sunucu.mjs  →  http://127.0.0.1:5173
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), process.argv[2] || 'web');  // node sunucu.mjs dist  → derlenmiş sürüm
const PORT = Number(process.env.PORT) || 5173;
const TURLER = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json',
};

http.createServer(async (ist, yan) => {
  try {
    let yol = decodeURIComponent(new URL(ist.url, 'http://x').pathname);
    if (yol.endsWith('/')) yol += 'index.html';
    const dosya = path.join(KOK, path.normalize(yol));
    if (!dosya.startsWith(KOK)) { yan.writeHead(403).end(); return; }
    const veri = await readFile(dosya);
    yan.writeHead(200, { 'Content-Type': TURLER[path.extname(dosya)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    yan.end(veri);
  } catch {
    yan.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Bulunamadı');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Maç Günü: http://127.0.0.1:${PORT}`));
