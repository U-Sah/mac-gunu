# ⚽ Maç Günü

Sadece futbol. Bugünün ve bu haftanın maçları, canlı skorlar, favori takımlar, yayın kanalları
ve her sabah 09:00'da mailine gelen günlük maç listesi. Telefonda ve bilgisayarda çalışır.

Tasarım kararları: [docs/tasarim.md](docs/tasarim.md)

## Neler var?

| | |
|---|---|
| **Bugün / Bu Hafta** | Günün maçları; hafta görünümünde gün gün seçim |
| **Canlı skor** | Maç oynanırken her 30 sn'de yenilenir, gol olunca skor yanıp söner ve bildirim çıkar |
| **Favori takımlar** | Maça dokun → takımın yanındaki ☆'a bas ya da Ayarlar'dan ara. Favori maçları en üstte |
| **Kanal** | Her maçın yanında Türkiye yayıncısı (beIN Sports, S Sport, TRT/tabii, HT Spor…) |
| **Sabah maili** | Her gün 09:00'da (TR) günün listesi + dün favorilerinin sonuçları |
| **Telefon & PC** | Telefonda alt menü + kartlar, PC'de sol menü + geniş liste. Ana ekrana eklenebilir |

Kanalları değiştirmek için: `web/ligler.js` (her lig için `kanal` ve `dijital`).

## Bilgisayarda denemek

```powershell
node sunucu.mjs
```
Sonra tarayıcıda http://127.0.0.1:5173 adresini aç.

## Yayına alma (ücretsiz, 7/24)

Uygulama ve mail **GitHub** üzerinde çalışır; bilgisayarının açık olması gerekmez.

1. github.com'da yeni bir depo oluştur (ör. `mac-gunu`) ve bu klasördeki dosyaları yükle.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions** seç.
   Birkaç dakika içinde uygulama `https://KULLANICI-ADIN.github.io/mac-gunu/` adresinde açılır.
3. Telefonda bu adresi aç → Paylaş / menü → **Ana ekrana ekle**.

## Sabah maili kurulumu

1. **Gmail uygulama şifresi oluştur** (normal şifren değil):
   Google Hesabı → Güvenlik → 2 Adımlı Doğrulama açık olmalı → https://myaccount.google.com/apppasswords
   → bir ad ver (ör. "Maç Günü") → çıkan 16 haneli şifreyi kopyala.
2. GitHub deposunda **Settings → Secrets and variables → Actions → New repository secret**:
   - `GMAIL_KULLANICI` → Gmail adresin
   - `GMAIL_UYGULAMA_SIFRESI` → 16 haneli uygulama şifresi
   - `ALICI` → (isteğe bağlı) mailin gideceği adres; boş bırakırsan Gmail adresine gider
3. `ayarlar.json` dosyasında favori takımlarını ve uygulama adresini düzenle:
   ```json
   { "favoriTakimlar": ["Galatasaray", "Fenerbahçe"], "uygulamaAdresi": "https://KULLANICI-ADIN.github.io/mac-gunu/" }
   ```
   (Uygulamadaki Ayarlar → "Sabah maili için favoriler" kutusundan hazır metni kopyalayabilirsin.)
4. Denemek için: depoda **Actions → Sabah maili → Run workflow**. Mail bir dakika içinde gelir.

Not: GitHub zamanlanmış işleri bazen birkaç dakika geç başlatır; mail 09:00–09:15 arası gelebilir.
GitHub, 60 gün boyunca hiç değişiklik olmayan depolarda zamanlanmış işleri durdurabilir;
böyle bir uyarı maili gelirse Actions sekmesinden tekrar etkinleştirmen yeterli.

## Bilinen sınırlar

- Veri ESPN'in herkese açık skor servisinden gelir (anahtar gerekmez). Bu serviste Türk liglerinden
  yalnızca **Süper Lig** var; 1. Lig ve Türkiye Kupası yok.
- ESPN'in takip ettiği 220 lig/kupanın tamamı listelenir. 52'si kanal bilgisiyle gruplanmıştır; kalan 168'i
  "Diğer ligler ve kupalar" ile "Kadın, genç ve hazırlık maçları" gruplarındadır (yayıncısı bilinmiyor,
  `web/espn-ligler.js`). Avusturya, Danimarka, Meksika ve Japonya başlangıçta kapalıdır; her şey Ayarlar'dan
  tek tek ya da grup halinde açılıp kapatılır.
- Kanal bilgisi **lig bazlıdır** (2026-27 sezonu yayıncıları). "beIN Sports 1 mi 2 mi" gibi maç bazlı
  ayrıntı yoktur. Milli maç kanalı (ATV / A Spor) yalnızca Türkiye'nin maçlarında gösterilir.
  Yayıncısı doğrulanamayan ligler için "Kanal bilinmiyor" yazar; `web/ligler.js` içinden ekleyebilirsin.
- Takım logoları ESPN'den gelir; ESPN'in logo sunucusu Türkiye'de erişilemeyebildiği için wsrv.nl
  görsel aracısı üzerinden alınır (o da olmazsa takımın baş harfleri gösterilir).
- İnternet yokken uygulama açılır ve son yüklenen maç listesini (logolarla) "güncel olmayabilir"
  uyarısıyla gösterir; bağlantı gelince kendiliğinden yenilenir.

## Dosyalar

```
web/            Uygulama (GitHub Pages bu klasörü yayınlar)
  index.html    Sayfa iskeleti
  styles.css    Tasarım (telefon + PC)
  app.js        Arayüz, canlı yenileme, favoriler
  veri.js       Maç verisini çeker ve çevirir (uygulama + mail ortak)
  ligler.js     Ligler ve Türkiye yayıncıları  ← kanalları buradan düzenle
  espn-ligler.js  ESPN'deki diğer tüm ligler (yayıncısı bilinmeyenler)
mail/gonder.mjs Sabah maili
ayarlar.json    Mail için favori takımlar
.github/workflows/  Sabah maili zamanlayıcısı + otomatik yayınlama
sunucu.mjs      Bilgisayarda denemek için yerel sunucu
```
