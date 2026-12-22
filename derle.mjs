// Yayın için sıkıştırılmış sürümü üretir:  npm run derle   →  dist/
// - JS modülleri tek dosyada birleştirilip küçültülür, CSS/HTML/SVG/JSON küçültülür, PNG'ler yeniden sıkıştırılır.
// - Dosya adlarına içerik özeti eklenir (app-XXXX.js); böylece her yayında telefonlar yeni sürümü hemen alır.
import { build, transform } from 'esbuild';
import { minify as htmlKucult } from 'html-minifier-terser';
import sharp from 'sharp';
import { readFile, writeFile, rm, mkdir, readdir, stat } from 'node:fs/promises';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import path from 'node:path';

const KAYNAK = 'web', HEDEF = process.argv[2] || 'dist';
await rm(HEDEF, { recursive: true, force: true });
await mkdir(HEDEF, { recursive: true });
const oku = f => readFile(path.join(KAYNAK, f), 'utf8');
const yaz = (f, v) => writeFile(path.join(HEDEF, f), v);

// 1) JS + CSS: birleştir, küçült, özetli ad ver
const sonuc = await build({
  entryPoints: [`${KAYNAK}/app.js`, `${KAYNAK}/styles.css`],
  bundle: true, minify: true, format: 'esm', target: 'es2022',
  outdir: HEDEF, entryNames: '[name]-[hash]', legalComments: 'none', charset: 'utf8', metafile: true, logLevel: 'warning',
});
const cikti = Object.keys(sonuc.metafile.outputs).map(f => path.basename(f));
const appJs = cikti.find(f => /^app-.*\.js$/.test(f));
const stilCss = cikti.find(f => /^styles-.*\.css$/.test(f));

// 2) index.html
let html = await oku('index.html');
html = html.replace(/styles\.css(\?v=\d+)?/, stilCss).replace(/app\.js(\?v=\d+)?/, appJs);
html = await htmlKucult(html, {
  collapseWhitespace: true, removeComments: true, removeRedundantAttributes: true, removeScriptTypeAttributes: false,
  useShortDoctype: true, minifyCSS: true, collapseBooleanAttributes: true, sortAttributes: true, sortClassName: true,
});
await yaz('index.html', html);

// 3) SVG ve manifest
const svg = (await oku('ikon.svg')).replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
await yaz('ikon.svg', svg);
await yaz('manifest.webmanifest', JSON.stringify(JSON.parse(await oku('manifest.webmanifest'))));

// 4) PNG: palete indirip en yüksek sıkıştırma; daha büyük çıkarsa orijinal kalır
for (const f of (await readdir(KAYNAK)).filter(f => f.endsWith('.png'))) {
  const asil = await readFile(path.join(KAYNAK, f));
  const yeni = await sharp(asil).png({ palette: true, quality: 90, compressionLevel: 9, effort: 10 }).toBuffer();
  await writeFile(path.join(HEDEF, f), yeni.length < asil.length ? yeni : asil);
}

// 5) Service worker: dosya listesi ve sürüm otomatik
const dosyalar = ['./', 'index.html', stilCss, appJs, 'ikon.svg', 'ikon-192.png', 'ikon-512.png', 'manifest.webmanifest'];
const surum = createHash('sha1').update(dosyalar.join() + html).digest('hex').slice(0, 10);
let sw = await oku('sw.js');
sw = sw.replace(/const SURUM = '[^']*';/, `const SURUM = 'macgunu-${surum}';`)
       .replace(/const DOSYALAR = \[[^\]]*\];/, `const DOSYALAR = ${JSON.stringify(dosyalar)};`);
await yaz('sw.js', (await transform(sw, { minify: true, target: 'es2022', legalComments: 'none' })).code);

// 6) Rapor
const boyut = async d => {
  let t = 0, gz = 0;
  for (const f of await readdir(d)) {
    const v = await readFile(path.join(d, f));
    if ((await stat(path.join(d, f))).isFile()) { t += v.length; gz += /\.(png)$/.test(f) ? v.length : gzipSync(v, { level: 9 }).length; }
  }
  return { t, gz };
};
const kb = n => (n / 1024).toFixed(1) + ' KB';
const once = await boyut(KAYNAK), sonra = await boyut(HEDEF);
console.log(`Kaynak : ${kb(once.t)} (gzip ile ${kb(once.gz)})`);
console.log(`Derleme: ${kb(sonra.t)} (gzip ile ${kb(sonra.gz)})  →  %${Math.round(100 - sonra.gz / once.gz * 100)} daha küçük`);
for (const f of (await readdir(HEDEF)).sort()) {
  const v = await readFile(path.join(HEDEF, f));
  console.log(`  ${f.padEnd(26)} ${kb(v.length).padStart(9)}   br: ${kb(brotliCompressSync(v).length)}`);
}
