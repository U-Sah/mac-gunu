# Ev Ağım: tasarım

Durum: onay bekliyor. Tarih: 26.12.2026

## Amaç
Aynı modeme bağlı cihazları bulan ve kullanıcının kendi cihazlarının ekranını uzaktan görüp kontrol etmesini
sağlayan Türkçe uygulama. Windows ve Android'de çalışır.

**Kullanıcının söyledikleri:** aynı modemdeki cihazlara erişmek; amaç ekranlarını kontrol etmek; ekran
kontrolünü hazır bir araca bırakmadan kendimiz yazmak (2. yol); telefonu kontrol etmek öncelikli; bağlanılacak
telefondan onay yalnızca bir kez alınsın, her bağlantıda istenmesin.
Aşağıdaki diğer kararlar öneridir.

## Hedefler
- Ağdaki cihazları listelemek, yeniden adlandırmak.
- Ev Ağım kurulu bir cihazın ekranını tek dokunuşla açıp fare, klavye ve dokunmayla kontrol etmek.
- Trafiğin tamamı ev ağında kalsın; hesap, sunucu ve internet gerekmesin.

## Kapsam dışı
- İnternetten (ev dışından) erişim, dosya gönderme, ses aktarımı.
- iPhone, TV, Mac ve Linux'un kontrol edilmesi.
- Windows kilit ekranı, yönetici onayı (UAC) penceresi ve yönetici olarak açılmış pencerelerin kontrolü.

## Olmaması gerekenler
- Eşleştirilmemiş bir cihaz ekranı göremez, kontrol edemez.
- Gizli izleme olmaz: ekranı görülen cihazda bu her zaman açıkça belli olur ve tek dokunuşla kesilir.
- Maç Günü'nün kodu, derlemesi ve yayını etkilenmez.

## Yaklaşımlar
1. Ev Ağım + RustDesk: daha az iş, denenmiş altyapı; ama her cihaza ikinci bir uygulama gerekir.
2. **Her şeyi kendimiz yazmak (kullanıcının seçimi):** tek uygulama, tam denetim; daha büyük iş.
3. Windows Uzak Masaüstü: Windows Home'a bağlanamaz, telefonu kontrol edemez.

Sıfırdan yazılan kısım uygulamanın kendisidir. Görüntü sıkıştırma ve şifreleme için standart, hazır bileşenler
(WebRTC, TLS) kullanılır; kendi şifreleme yöntemimiz yazılmaz.

## Kullanım
```
Ev Ağım                              [Yeniden tara]
 Bu cihaz: Salon PC     Kontrole izin ver: (açık)
● Mutfak PC   192.168.1.42   [Ekranı kontrol et]
● Telefonum   192.168.1.31   [Eşleştir]
● Yazıcı      192.168.1.40   [Panel]
● Bilinmeyen  192.168.1.57   Ev Ağım kurulu değil
○ Eski PC     son görülme: dün
```

**İlk eşleştirme:** Eşleştir'e basınca iki ekranda da aynı 6 haneli kod görünür. Kullanıcı kodların aynı
olduğunu iki cihazda da onaylar. Sonra kod sorulmaz. Eşleşme ayarlardan silinebilir.

**Bağlanma:** telefonda onay bir kez, eşleştirme sırasında alınır; sonraki bağlantılar sormadan açılır. İzin
telefondan istendiği an geri alınabilir. Windows'ta her eşleştirilmiş cihaz için "her seferinde sor" (varsayılan,
30 saniye yanıt gelmezse reddeder) ya da "sormadan bağlansın" seçilir.

**Kontrol ekranı:** görüntü pencereye sığar. Üst çubukta klavye, monitör seçimi ve Bağlantıyı kes bulunur.
Telefondan bilgisayara: dokunma = tıklama, uzun basma = sağ tık, iki parmak = kaydırma, kıstırma = yakınlaştırma.
Bilgisayardan telefona: tıklama = dokunma, sürükleme = kaydırma; Geri, Ana ekran, Son uygulamalar düğmeleri.

**Kontrol edilen cihaz:** ekranın üstünde sürekli "Telefonum bu ekranı kontrol ediyor [Kes]" çubuğu görünür
(Android'de kalıcı bildirim). Çubuk kapatılamaz.

## Aşamalar
1. **Telefonu kontrol etme:** cihaz listesi, eşleştirme, tek seferlik telefon kurulumu, Android ekranının
   Windows'tan ve başka bir Android'den kontrolü. Tek başına kullanılabilir.
2. **Bilgisayarı kontrol etme:** Windows ekranının başka bir Windows'tan ve Android'den kontrolü.

Her aşamanın ayrı uygulama planı olur. 2. aşama, 1. aşama gerçek cihazlarda denendikten sonra başlar.

## Yapı
Hepsi yeni `ev-agim/` klasöründedir:

| Parça | Görevi |
|---|---|
| `arayuz/` | Ortak HTML/CSS/JS arayüz: liste, eşleştirme, kontrol ekranı |
| `ortak/` | Platformdan bağımsız mantık: mesaj biçimi, kod hesabı, koordinat dönüşümü |
| `windows/` | Electron: keşif, güvenli bağlantı, telefon kurulum yardımcısı; 2. aşamada ekran yakalama, fare/klavye |
| `android/` | Capacitor + Java eklentisi: keşif, güvenli bağlantı, ekran paylaşımı ve dokunma |

- **Keşif:** Ev Ağım kurulu cihazlar kendilerini mDNS ile duyurur (`_evagim._tcp`). Diğer cihazlar için yalnızca
  cihazın kendi yerel alt ağı taranır, en çok 254 adres. Android ARP tablosunu okutmadığı için telefondaki liste
  bilgisayardakinden eksik olabilir. Keşif bilgisi güvenilir sayılmaz; kimlik yalnızca sertifikayla doğrulanır.
- **Kimlik ve bağlantı:** her kurulum kendi anahtarını ve sertifikasını üretir. Özel anahtar Windows'ta
  Electron safeStorage ile, Android'de Keystore'da korunur. Cihazlar arası kanal karşılıklı sertifikalı TLS'dir;
  eşleşmeden sonra yalnızca kayıtlı sertifika parmak izi kabul edilir.
- **Eşleştirme kodu:** Bluetooth'taki sayı karşılaştırması gibi çalışır. Taraflar önce rastgele değerlerinin özetini,
  sonra değerleri gönderir; kod iki sertifika parmak izi ve iki değerden hesaplanır. Böylece araya giren biri
  aynı kodu çıkaracak sertifikayı deneyerek bulamaz. Eşleştirme 60 saniyede düşer, art arda denemeler yavaşlatılır.
- **Görüntü ve komutlar:** WebRTC. Bağlantı bilgisi ve DTLS parmak izleri doğrulanmış TLS kanalından gider.
  STUN/TURN sunucusu kullanılmaz; yalnızca yerel adresler kabul edilir. Komutlar WebRTC veri kanalından,
  görüntüye göre 0–1 arası oransal koordinatlarla gider.
- **Windows girdisi (2. aşama):** `koffi` ile Windows'un `SendInput` işlevi. Metin Unicode olarak gönderilir (ğ, ş, ı bozulmasın).
- **Android ekranı (1. aşama):** MediaProjection + WebRTC; dokunma için AccessibilityService.
- Arayüz sayfası Node'a erişemez; Maç Günü'ndeki gibi dar bir preload köprüsü kullanılır. Komut mesajları tür,
  uzunluk ve aralık açısından denetlenir; ağdan gelen hiçbir şey dosya yolu ya da program olarak çalıştırılmaz.

## Hata durumları
- Cihaz kapalı ya da ağdan çıktı: "Cihaza ulaşılamıyor" ve Yeniden dene.
- Bağlantı koptu: 10 saniye yeniden denenir. Kopunca basılı kalan bütün tuşlar ve fare düğmeleri bırakılır.
- Windows Güvenlik Duvarı engeli: izin adımı anlatılır; kural yalnızca özel ağlar içindir.
- Misafir ağı ya da modemde cihaz yalıtımı: cihaz bulunamazsa olası neden olarak gösterilir.
- Kayıtlı cihazın sertifikası değişmiş: bağlanılmaz, yeniden eşleştirme istenir.
- Yönetici penceresi öndeyse Windows komutu engeller: kontrol edene neden çalışmadığı söylenir.

## Telefonda tek seferlik onay
Android normalde her ekran paylaşımında onay penceresi açar. Bir uygulamanın bunu kendi başına kalıcı
kapatması mümkün değildir; telefonun sahibi USB hata ayıklama ile bir kez izin verebilir:
`appops set <paket> PROJECT_MEDIA allow`. droidVNC-NG ve Tasker da bu yolu belgeler.

- **Kurulum (telefon başına bir kez):** telefon kabloyla bilgisayara bağlanır, telefonda USB hata ayıklama onaylanır.
  Windows uygulamasındaki "Telefonu hazırla" adımları gösterir ve yalnızca bu izni verir. Erişilebilirlik izni
  telefonun ayarlarından elle açılır. Kurulum bitince USB hata ayıklamanın kapatılması önerilir.
- **İzin yoksa ya da üretici sıfırladıysa:** uygulama çalışmaya devam eder, ama her bağlantıda Android'in onay penceresi
  çıkar. İznin durumu her bağlantıda denetlenir ve kullanıcıya söylenir.
- **Seçilmeyen yol:** Erişilebilirlik hizmetinin ekran görüntüsü işlevi kablo istemez ama görüntü sıklığı sistemce
  sınırlıdır; akıcı kontrol için yetersizdir.
- Kontrol sürerken kalıcı bildirim ve [Kes] düğmesi hep görünür; Android'in kendi göstergesi gizlenmez.

**Kalan sınırlar**
- Yeni Android sürümlerinde (15 QPR1 ve sonrası) ekran kilitlenince paylaşım durur. Oturum sürerken ekran açık tutulur.
  PIN'le kilitli bir telefonun uzaktan açılması vaat edilmez.
- Erişilebilirlik izninde önce "kısıtlanmış ayarlara izin ver" adımı gerekebilir.
- Banka uygulamaları gibi korumalı ekranlar siyah görünür.
- Üreticinin pil tasarrufu uygulamayı kapatabilir; kurulumda pil kısıtlaması kaldırma adımı gösterilir.

**İlk iş:** tek seferlik iznin kullanıcının telefonunda, yeniden başlatmadan sonra da çalıştığı küçük bir deneme
uygulamasıyla doğrulanır. Çalışmazsa devam etmeden kullanıcıya dönülür.

## Deneme
- `ortak/` için birim testleri: mesaj denetimi, kod hesabı, koordinatlar, tuşların bırakılması.
- Eşleştirme ve bağlantı için aynı makinede iki örnekle uçtan uca test. Şunlar reddedilmeli: eşleşmemiş cihaz,
  değişmiş sertifika, izin verilmemiş oturum, bozuk komut.
- GitHub Actions: Windows'ta gerçek `SendInput` testi, Android'de derleme ve emülatörde açılış.
- Gerçek ev ağı, güvenlik duvarı ve gecikme kullanıcının cihazlarında denenir. Hedef: kablolu ya da iyi Wi-Fi'da
  gecikme 200 ms'nin altında.

## Dağıtım
Kendi iş akışı (`ev-agim.yml`), yalnızca `ev-agim/` değişince çalışır; Windows EXE ve imzasız APK üretir.
APK, Maç Günü'ndeki gibi kullanıcının bilgisayarındaki anahtarla imzalanır. EXE imzasız olduğundan
SmartScreen uyarısı çıkabilir.

## Geliştirene bırakılanlar
Renkler ve ikon, kesin kütüphane sürümleri, port numarası, görüntü kalitesi ayarları, dosya adları.
