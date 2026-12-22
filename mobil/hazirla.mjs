// Derlenmiş web sürümünü (../dist) www/ klasörüne kopyalar ve uygulama ikonunu üretir.
// Önce kökte "npm run derle" çalışmış olmalı.
import { rmSync, mkdirSync, readdirSync, copyFileSync, readFileSync } from 'node:fs';
import sharp from 'sharp';

rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const f of readdirSync('../dist')) copyFileSync(`../dist/${f}`, `www/${f}`);

mkdirSync('assets', { recursive: true });
const svg = readFileSync('../web/ikon.svg');
const kare = { r: 10, g: 17, b: 14, alpha: 1 }; // #0a110e
// Tam ikon (köşeler koyu zemin) ve uyarlanabilir ikon için ön plan/arka plan
await sharp(svg, { density: 300 }).resize(1024, 1024).flatten({ background: kare }).png().toFile('assets/icon-only.png');
await sharp(svg, { density: 300 }).resize(680, 680).extend({ top: 172, bottom: 172, left: 172, right: 172, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile('assets/icon-foreground.png');
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: kare } }).png().toFile('assets/icon-background.png');
await sharp(svg, { density: 300 }).resize(600, 600).extend({ top: 1066, bottom: 1066, left: 1066, right: 1066, background: kare }).png().toFile('assets/splash.png');
await sharp('assets/splash.png').toFile('assets/splash-dark.png');
console.log('www/ ve assets/ hazır');
