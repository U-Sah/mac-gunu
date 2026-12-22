// Günün maç listesini mail olarak gönderir.
// GitHub Actions her sabah 09:00'da (Türkiye) çalıştırır.
//
// Gerekli ortam değişkenleri (GitHub > Settings > Secrets and variables > Actions):
//   GMAIL_KULLANICI         gönderen Gmail adresi
//   GMAIL_UYGULAMA_SIFRESI  Gmail "uygulama şifresi" (normal şifre değil)
//   ALICI                   (isteğe bağlı) alıcı adres; boşsa GMAIL_KULLANICI'ya gider
//
// Denemek için:  node mail/gonder.mjs --onizleme   (göndermez, onizleme.html yazar)
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { maclariGetir, trGun, gunEkle, gunYazi, ligeGoreGrupla, macFavoriMi, favoriMi, ligKanalOzeti } from '../web/veri.js';

const KOK = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const onizleme = process.argv.includes('--onizleme');

const ayarlar = JSON.parse(await readFile(path.join(KOK, 'ayarlar.json'), 'utf8'));
const favoriler = ayarlar.favoriTakimlar || [];

const bugun = trGun();
const dun = gunEkle(bugun, -1);
const [tumBugun, dunMaclar] = await Promise.all([maclariGetir([bugun]), maclariGetir([dun])]);
// Varsayılan olarak kapalı ligler mailde yer almaz; ama favori takımın maçıysa gösterilir
const bugunMaclar = tumBugun.filter(m => !m.lig.gizli || macFavoriMi(m, favoriler));
const dunFavori = dunMaclar.filter(m => m.durum.tip === 'bitti' && macFavoriMi(m, favoriler));

// ---------- HTML ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const R = { zemin: '#f3f6f4', kart: '#ffffff', cizgi: '#e3ebe6', metin: '#12201a', soluk: '#5f7469', yesil: '#1f7a4a', altin: '#b7791f' };

const takimAdi = t => favoriMi(t.ad, favoriler) ? `<b style="color:${R.altin}">★ ${esc(t.ad)}</b>` : esc(t.ad);

function satir(m, ilk, { sonuc = false } = {}) {
  const ust = ilk ? '0' : `1px solid ${R.cizgi}`;
  const td = `border-top:${ust};padding:10px 6px;font-size:14px;`;
  const orta = sonuc || m.durum.tip !== 'once'
    ? `<b>${esc(m.ev.skor)} - ${esc(m.dep.skor)}</b>`
    : '<span style="color:#9aaba2">-</span>';
  const zaman = m.durum.tip === 'iptal' ? esc(m.durum.etiket) : esc(m.saat);
  const sag = sonuc
    ? `<span style="color:${R.soluk};font-size:12px">${esc(m.lig.ad)}</span>`
    : m.kanal
      ? `<span style="display:inline-block;padding:2px 8px;border-radius:6px;background:#e7f6ee;color:${R.yesil};font-weight:600;font-size:12px;white-space:nowrap">${esc(m.kanal)}</span>`
      : `<span style="color:#9aaba2;font-size:12px">Kanal bilinmiyor</span>`;
  return `<tr>
    <td style="${td}padding-left:14px;color:${R.soluk};width:48px;white-space:nowrap">${zaman}</td>
    <td style="${td}text-align:right">${takimAdi(m.ev)}</td>
    <td style="${td}text-align:center;width:52px;white-space:nowrap">${orta}</td>
    <td style="${td}">${takimAdi(m.dep)}</td>
    <td style="${td}padding-right:14px;text-align:right">${sag}</td>
  </tr>`;
}

function blok(baslik, maclar, { renk = R.metin, alt = '', sonuc = false } = {}) {
  return `<tr><td style="padding:18px 0 6px">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
      <td style="font-size:15px;font-weight:700;color:${renk};padding:0 4px">${baslik}</td>
      <td style="font-size:12px;color:${R.soluk};text-align:right;padding:0 4px">${esc(alt)}</td>
    </tr></table>
  </td></tr>
  <tr><td style="background:${R.kart};border:1px solid ${R.cizgi};border-radius:12px;overflow:hidden">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">${maclar.map((m, i) => satir(m, i === 0, { sonuc })).join('')}</table>
  </td></tr>`;
}

const tarihYazi = gunYazi(bugun);
const favoriBugun = bugunMaclar.filter(m => macFavoriMi(m, favoriler));
let govde = '';
if (favoriBugun.length) govde += blok('★ Favorilerin bugün', favoriBugun, { renk: R.altin });
if (bugunMaclar.length) {
  for (const g of ligeGoreGrupla(bugunMaclar)) {
    govde += blok(esc(g.lig.ad), g.maclar, { alt: g.lig.dijital && !g.lig.sadeceTurkiye ? `İnternet: ${g.lig.dijital}` : '' });
  }
} else {
  govde += `<tr><td style="padding:18px 0 0"></td></tr><tr><td style="padding:28px 16px;text-align:center;background:${R.kart};border:1px solid ${R.cizgi};border-radius:12px">
    <div style="font-size:34px">🌙</div>
    <div style="font-size:17px;font-weight:700;margin-top:6px">Bugün takip ettiğin liglerde maç yok</div>
    <div style="color:${R.soluk};font-size:14px;margin-top:4px">Haftanın geri kalanı için uygulamaya göz atabilirsin.</div>
  </td></tr>`;
}
if (dunFavori.length) govde += blok('Dün favorilerin', dunFavori, { renk: R.soluk, sonuc: true });

const buton = ayarlar.uygulamaAdresi
  ? `<tr><td style="padding:22px 0 4px;text-align:center"><a href="${esc(ayarlar.uygulamaAdresi)}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:${R.yesil};color:#fff;text-decoration:none;font-weight:700">Canlı skorlar için uygulamayı aç →</a></td></tr>`
  : '';

const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Maç Günü</title></head>
<body style="margin:0;background:${R.zemin};font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${R.metin}">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${R.zemin}"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px">
  <tr><td style="background:#0f3d26;background-image:linear-gradient(135deg,#1f7a4a,#0f3d26);border-radius:14px;padding:22px">
    <div style="color:#9fe7bf;font-size:13px;font-weight:600;letter-spacing:.04em">⚽ MAÇ GÜNÜ</div>
    <div style="color:#fff;font-size:24px;font-weight:800;margin-top:4px">${esc(tarihYazi)}</div>
    <div style="color:#cdeedb;font-size:14px;margin-top:4px">${bugunMaclar.length ? `Bugün ${bugunMaclar.length} maç var${favoriBugun.length ? ` · ${favoriBugun.length} tanesi favorilerinden` : ''}` : 'Bugün maç yok'}</div>
  </td></tr>
  ${govde}
  ${buton}
  <tr><td style="padding:22px 4px 6px;color:#8a9b92;font-size:12px;text-align:center;line-height:1.6">
    Saatler Türkiye saatidir. Kanallar lig bazlıdır, maç günü yayıncı değişebilir.<br>Veri: ESPN · Bu mail her sabah 09:00'da otomatik gönderilir.
  </td></tr>
</table></td></tr></table></body></html>`;

// Düz metin sürümü (HTML göstermeyen mail programları için)
const metin = [
  `MAÇ GÜNÜ — ${tarihYazi}`, '',
  ...(bugunMaclar.length ? ligeGoreGrupla(bugunMaclar).flatMap(g => [
    `${g.lig.ad} (${ligKanalOzeti(g.lig) || 'kanal bilinmiyor'})`,
    ...g.maclar.map(m => `  ${m.saat}  ${m.ev.ad} - ${m.dep.ad}${m.kanal && g.lig.sadeceTurkiye ? `  [${m.kanal}]` : ''}${macFavoriMi(m, favoriler) ? '  ★' : ''}`), '',
  ]) : ['Bugün maç yok.']),
].join('\n');

const kisaTarih = gunYazi(bugun, { day: 'numeric', month: 'long', weekday: 'long' });
const konu = bugunMaclar.length
  ? `⚽ Bugün ${bugunMaclar.length} maç${favoriBugun.length ? ` · ★ ${favoriBugun.slice(0, 2).map(m => `${m.ev.kisa}-${m.dep.kisa}`).join(', ')}` : ''} — ${kisaTarih}`
  : `⚽ Bugün maç yok — ${kisaTarih}`;

if (onizleme) {
  const dosya = path.join(KOK, 'onizleme.html');
  await writeFile(dosya, html, 'utf8');
  console.log(`Konu: ${konu}\nÖnizleme yazıldı: ${dosya}\n\n${metin}`);
  process.exit(0);
}

const { GMAIL_KULLANICI, GMAIL_UYGULAMA_SIFRESI, ALICI } = process.env;
if (!GMAIL_KULLANICI || !GMAIL_UYGULAMA_SIFRESI) {
  console.error('GMAIL_KULLANICI ve GMAIL_UYGULAMA_SIFRESI tanımlı değil. README.md içindeki "Sabah maili" adımlarına bak.');
  process.exit(1);
}
const nodemailer = (await import('nodemailer')).default;
const tasiyici = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: GMAIL_KULLANICI, pass: GMAIL_UYGULAMA_SIFRESI.replace(/\s+/g, '') },
});
const bilgi = await tasiyici.sendMail({
  from: `"Maç Günü" <${GMAIL_KULLANICI}>`,
  to: ALICI || GMAIL_KULLANICI,
  subject: konu,
  text: metin,
  html,
});
console.log('Mail gönderildi:', bilgi.messageId, '·', konu);
