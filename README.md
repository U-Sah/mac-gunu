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
| **Arka planda gol bildirimi** | Masaüstü ve Android uygulamasında favori takım gol atınca uygulama kapalıyken de bildirim gelir (aşağıya bak) |
| **Sabah maili** | Her gün 09:00'da (TR) günün maç listesi ve kanalları |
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
3. `ayarlar.json` dosyasında uygulama adresini düzenle (mailin altındaki düğme buraya gider):
   ```json
   { "uygulamaAdresi": "https://KULLANICI-ADIN.github.io/mac-gunu/" }
   ```
4. Denemek için: depoda **Actions → Sabah maili → Run workflow**. Mail bir dakika içinde gelir.

Not: GitHub zamanlanmış işleri saatlerce geciktirebiliyor. Bu yüzden iş TSİ 03:37'den itibaren birkaç kez
tetiklenir; ilk başlayan çalışma 09:00'a kadar bekleyip gönderir, sonrakiler o günün işaretini görüp atlar.
GitHub, 60 gün boyunca hiç değişiklik olmayan depolarda zamanlanmış işleri durdurabilir;
böyle bir uyarı maili gelirse Actions sekmesinden tekrar etkinleştirmen yeterli.

## Bilinen sınırlar

- Veri ESPN'in herkese açık skor servisinden gelir (anahtar gerekmez). Bu serviste Türk liglerinden
  yalnızca **Süper Lig** var.
- Masaüstü, Android uygulaması ve sabah maili ayrıca **mackolik.com**'un canlı sonuç verisini kullanır: aynı maç
  iki kaynakta varsa tek kayıt olur (ESPN'in kanal bilgisi korunur, skor daha güncel olandan alınır), yalnızca
  Maçkolik'te olan maçlar kendi ligleriyle eklenir. Türk ligleri ("Türkiye (Maçkolik)") açık, diğer ülkelerinki
  kapalı başlar. Tarayıcıdaki web sürümü Maçkolik'i kullanamaz: site başka sitelerden okumaya (CORS) izin vermiyor.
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

## Android ve Windows uygulaması

- **Windows (.exe):** `masaustu/` klasörü (Electron). `cd masaustu && npm ci && npm run derle` →
  `masaustu/cikti/` içinde kurulum ve taşınabilir EXE. Klasör yolunda Türkçe karakter varsa kurulum
  paketleyicisi (NSIS) hata verir; o durumda proje kopyasını `C:\\mac-gunu` gibi bir yerde derle.
- **Android (.apk):** `mobil/` klasörü (Capacitor). GitHub'da **Actions → Android ve Windows uygulamaları →
  Run workflow** ile derlenir; çıkan imzasız APK, bilgisayardaki anahtarla (`imza/`, depoya yüklenmez) imzalanır:
  `zipalign -p 4 app-release-unsigned.apk hizali.apk` ve
  `apksigner sign --ks imza/macgunu.keystore --ks-key-alias macgunu --out MacGunu.apk hizali.apk`.
  Güncellemeler aynı anahtarla imzalanmalıdır; `imza/` klasörünü yedekle.
- Uygulamalar derlenmiş web sürümünü içinde taşır, maç verisini doğrudan ESPN ve Maçkolik'ten alır.

### Favori takım gol bildirimi (uygulama kapalıyken)

Ayarlar → **Favori takım golünde bildirim** açılınca:

- **Windows:** pencereyi kapatınca uygulama saat yanındaki simge alanında (tepside) çalışmaya devam eder ve
  Windows açılışında arka planda kendiliğinden başlar. Tamamen kapatmak için tepsideki simge → **Çıkış**;
  ayarı kapatınca Windows açılışındaki kayıt da silinir.
- **Android:** favori takımın maçı başlamadan birkaç dakika önce telefon uyanır, maç boyunca "Maç Günü · izleniyor"
  bildirimiyle 45 saniyede bir skoru kontrol eder, maç bitince kendini kapatır. Telefon yeniden başlasa da kurulu
  kalır. Bazı telefonlar (Xiaomi, Huawei, Samsung'un pil koruması) arka plan işlerini durdurabilir: Ayarlar'daki
  **Pil kısıtlamasını kaldır** düğmesiyle uygulamayı muaf tut.
- Her iki uygulamada **Deneme bildirimi gönder** düğmesi bildirimlerin göründüğünü kontrol etmeyi sağlar.
- Arka plan takibi yalnızca Maçkolik verisini kullanır; Maçkolik'te bulunmayan (yalnızca ESPN'de olan) maçlar için
  uygulama kapalıyken bildirim gelmez. Tarayıcıdaki web sürümü yalnızca sayfa açıkken bildirim gösterebilir.

## Test, derleme, güvenlik

- `npm test`: veri katmanı ve gol nöbetçisi testleri (sahte ESPN/Maçkolik yanıtlarıyla). `npm run test:canli`: gerçek ESPN'e bağlanır.
- `npm run derle`: sıkıştırılmış sürüm → `dist/` (JS tek dosya + küçültme, PNG sıkıştırma, içerik özetli dosya adları).
  GitHub Pages bu klasörü yayınlar; testler geçmezse yayın yapılmaz.
- Güvenlik: Content-Security-Policy, tüm dış veriler HTML'e kaçışlanarak yazılır, GitHub Actions sürümleri
  commit'e sabitlenmiştir. Semgrep (556 kural) ve `npm audit` ile tarandı.

## Dosyalar

```
web/            Uygulamanın kaynak kodu
  index.html    Sayfa iskeleti
  styles.css    Tasarım (telefon + PC)
  app.js        Arayüz, canlı yenileme, favoriler
  veri.js       Maç verisini çeker ve çevirir (uygulama + mail ortak)
  ligler.js     Ligler ve Türkiye yayıncıları  ← kanalları buradan düzenle
  espn-ligler.js  ESPN'deki diğer tüm ligler (yayıncısı bilinmeyenler)
derle.mjs       Sıkıştırılmış yayın sürümünü üretir (dist/)
test/           Veri testleri
masaustu/       Windows uygulaması (Electron)
mobil/          Android uygulaması (Capacitor)
mail/gonder.mjs Sabah maili
ayarlar.json    Mail ayarı (uygulama adresi)
.github/workflows/  Sabah maili, otomatik yayın, uygulama derleme
sunucu.mjs      Bilgisayarda denemek için yerel sunucu (node sunucu.mjs dist → derlenmiş sürüm)
```
