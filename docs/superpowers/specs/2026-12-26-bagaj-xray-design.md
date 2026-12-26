# Bagaj X-ray inceleme uygulaması: tasarım

Durum: onay bekliyor. Ayrı bir projedir; onaydan sonra kendi deposuna taşınır, "Maç Günü" koduna dokunmaz.

## Amaç

Bagaj X-ray cihazından alınmış bir görüntüde şüpheli nesneleri telefonda bulup göstermek.

**Kullanıcının kararları:** telefonda kullanılacak, analiz telefonun içinde yapılacak, internetteki açık veriler
kullanılacak, kullanıcı kendi görüntülerini de ekleyebilecek, ticari kullanım yok.

**Bu sürümde yok:** cihaza canlı bağlantı, videodan sürekli tarama, kullanıcı hesabı, sunucu, telefonda eğitim.

**Olmaması gereken:** "Temiz" ya da "güvenli" demek. Uygulama gerçek güvenlik kontrolünde karar verici değildir.

## Yaklaşımlar

| | Artı | Eksi |
|---|---|---|
| **A. Telefonda analiz (seçildi)** | Ücretsiz, internetsiz çalışır, görüntü dışarı çıkmaz | Küçük model gerekir |
| B. Sunucuda analiz | Daha büyük model | Ücret, internet, görüntü dışarı gider |
| C. Hazır yapay zekâ servisi | Eğitim gerekmez | Nesnenin yeri güvenilmez, görüntü başı ücret |

## Ekranlar

1. **İncele:** Galeriden seç ya da fotoğraf çek. Görüntü üstünde kutu, ad ve güven yüzdesi; altta liste.
   Araçlar: yakınlaştırma, kontrast, negatif, siyah-beyaz, hassasiyet ayarı. Her bulguda Doğru / Yanlış.
   Bulgu yoksa: "Şüpheli nesne tespit edilmedi. Bu, bagajın güvenli olduğu anlamına gelmez."
2. **Görüntülerim:** Parmakla kutu çizip ad seçme, kutuyu düzeltme ya da silme, "şüpheli nesne yok" işareti.
   Yanlış denen bulgu burada düzeltilir. Tümü tek zip olarak dışa aktarılır ve geri yüklenebilir.
3. **Hakkında:** Model sürümü, ölçülen başarı, veri kaynakları ve kullanım şartları.

Yalnızca kullanıcının tamamlandı işaretlediği görüntüler dışa aktarılan eğitim verisine girer.

## Tanınacak nesneler (14)

Bıçak/kesici, ateşli silah, makas, çekiç, pense, İngiliz anahtarı, tornavida, cop, çakmak, havai fişek, dart,
sprey, sıvı kabı, pil/powerbank.

Patlayıcı ve uyuşturucu kapsam dışıdır; kullanılan verilerde bu etiketler yoktur. Uygulama bunu açıkça yazar.

## Veri

Kaynak: Hugging Face `FrenchCastle/xray-baggages-customs`. Ticari olmayan araştırma kullanımı.

| Set | Görüntü | İşaretlediği nesneler |
|---|---:|---|
| DvXray | 32.000 (22.400'ü işaretsiz) | Sıvı kabı dışında 13 sınıfın hepsi |
| SIXray alt kümesi | 14.131 | Silah, bıçak, pense, anahtar, makas |
| CLCXray | 9.564 | Bıçak, makas, sıvı kabı, sprey |
| OPIXray | 8.885 | Bıçak, makas |

Toplam 64.580 görüntü, yaklaşık 17 GB. HiXray ilk sürümde yok: çoğunlukla telefon ve powerbank içerir, bıçak ve
silahı etiketlemez, yazarları resmî kullanım için imzalı taahhüt ister.

**Eksik etiket kuralı:** Bir set bir sınıfı etiketlemiyorsa o sınıf, o setin görüntülerinde eğitim hatasına
katılmaz ve başarı ölçümünde sayılmaz. Aksi hâlde model, etiketlenmemiş bir silahı "nesne yok" diye öğrenir.

**Bölme kuralı:** Setlerin kendi test bölümleri eğitime girmez. DvXray'de aynı bagajın iki görünümü aynı bölümde
kalır. Bölümler arası birebir ve çok benzer görüntüler eğitimden önce ayıklanır.

## Model ve eğitim

- YOLOX-Tiny, 640 piksel giriş, hazır COCO ağırlıklarından başlar (Apache-2.0). ONNX olarak dışa aktarılır.
- Eğitim, Kaggle'ın ücretsiz ekran kartında tek bir not defteriyle yapılır. Veri doğrudan oraya iner. Ara kayıt
  tutar, oturum kesilirse kaldığı yerden sürer. Kullanıcı telefondan başlatır (Kaggle hesabı ve telefon doğrulaması gerekir).
- Kullanıcının dışa aktardığı zip isteğe bağlı girdidir. Bir kısmı test için ayrılır; benzer kareler aynı tarafta kalır.
- Önce küçük bir alt kümeyle kısa bir deneme yapılır, sonra tam eğitim başlatılır.

## Başarı ölçümü

Eğitimde kullanılmamış görüntülerde, sınıf ve set bazında: nesnelerin kaçı yakalandı, kaçı kaçtı, işaretsiz
görüntülerde ne sıklıkla boşuna uyardı. Kullanıcının kendi görüntüleri ayrı raporlanır; asıl gösterge odur.

Başarı için önceden sayı verilmez. İlk ölçümden sonra varsayılan hassasiyet kullanıcıyla birlikte seçilir.
Yeni model, eskisinden aynı testte daha iyi değilse uygulamaya konmaz.

## Uygulamanın yapısı

- Kurulabilen web uygulaması (Android ve iPhone), derleme gerektirmeyen düz JavaScript; onnxruntime-web ile ayrı iş
  parçacığında çalışır. GitHub Pages'ten açılır, ilk açılıştan sonra internetsiz çalışır.
- Görüntü ve işaretler IndexedDB'de durur. Telefon tarayıcısı veriyi silebileceği için uygulama yedek almayı hatırlatır.
- Uygulama görüntüleri hiçbir yere göndermez.
- Parçalar: görüntü hazırlama, model çalıştırma, sonuç çizimi, etiketleme, saklama, zip aktarımı.

**Hatalar:** Bozuk dosya, yetersiz bellek ya da yüklenemeyen model açık bir mesajla gösterilir; hiçbir hata
"tespit edilmedi" gibi görünmez.

**Testler:** Kutu koordinatlarının dönüşümü, etiket ve zip gidiş-dönüşü, eksik etiket kuralı, bölme kuralı;
Python ile telefondaki modelin aynı görüntüde aynı sonucu vermesi; telefon boyutunda tarayıcı denemesi.

## Bilinen riskler

- Kullanıcının cihazı farklı renk kullanıyorsa başarı düşebilir; çare kendi görüntüleriyle eğitimdir.
- Ekran fotoğrafında parlama ve eğiklik sonucu bozar; dosyanın kendisi tercih edilir.
- Telefondaki analiz süresi henüz ölçülmedi. Yavaşsa giriş boyutu küçültülür.

## Yapım sırası

1. Eğitim not defteri ve kısa deneme
2. Telefon uygulaması (deneme modeliyle)
3. Tam eğitim ve başarı raporu
4. Kullanıcının görüntüleriyle iyileştirme

Klasör düzeni, görsel ayrıntılar ve eğitim ayarları yapana bırakılmıştır.
