# Maç Günü — Tasarım Notu (22.12.2026)

## Amaç
Sadece futbol maçlarını gösteren, telefonda ve bilgisayarda çalışan kişisel bir maç takip uygulaması.
Her sabah 09:00'da (Türkiye saati) günün maç listesi mail olarak gelir.

## Hedefler
- Bugün / Bu Hafta görünümleri (daha uzun dönem yok).
- Oynanan maçlarda canlı skor (30 sn'de bir yenilenir), gol olunca skor yanıp söner.
- Favori takımlar: yıldızla seç, favori maçları en üstte.
- Her maçta Türkiye'deki yayın kanalı/platformu.
- Telefon: tek sütun kart listesi, alt sekme çubuğu. PC: sol menü + geniş liste + canlı şerit.
- Ana ekrana eklenebilir (PWA).

## Kapsam dışı
- Hesap/giriş, sunucu, veritabanı. Uzun dönem fikstür, istatistik sayfaları.

## Yaklaşımlar
1. **Statik web uygulaması + GitHub Actions maili (seçilen).** Ücretsiz, bilgisayar kapalıyken de çalışır, kurulum gerektirmez.
2. Bilgisayarda sürekli açık Node sunucusu. Bilgisayar kapanınca mail gitmez — 7/24 şartını karşılamaz.
3. Ücretli API (API-Football vb.) + bulut fonksiyonu. Maç bazlı veri daha zengin ama anahtar/limit/maliyet getirir.

## Kararlar (benim kararlarım)
- Veri: ESPN'in herkese açık skor servisi (anahtarsız). `soccer/all/scoreboard?dates=YYYYMMDD` tüm ligleri tek istekte verir; lig kimliği `uid` içinde (`l:3946`). ESPN günü ABD saatine göre böler; Türkiye günü için bir önceki ve o günün verisi çekilip İstanbul saatine göre süzülür.
- Kanal: lig bazlı tablo (`web/ligler.js`), elle düzenlenebilir. Kaynak: 2026-27 sezonu haberleri (Teknoblog, DonanımHaber).
- Mail: Gmail SMTP + uygulama şifresi (GitHub Secrets). Cron `0 6 * * *` UTC = 09:00 TR. GitHub cron birkaç dakika gecikebilir.
- Mail için favoriler `ayarlar.json` dosyasında (tarayıcıdaki favoriler cihazda saklanır, uygulamadan kopyalanabilir).

## Bilinen sınırlar
- ESPN'de Türk liglerinden yalnızca Süper Lig var (1. Lig ve Türkiye Kupası yok).
- Kanal bilgisi lig bazlıdır; "beIN 1 mi 2 mi" gibi maç bazlı ayrıntı yoktur.
