#!/usr/bin/env bash
# Emülatörde APK'yı kurar, açar ve maç verisinin gelip gelmediğini kontrol eder.
# Çıktılar (deneme/ klasörü): ekran görüntüsü, ekran metni, uygulama günlüğü.
set -u
APK="$1"
mkdir -p deneme
adb install -r "$APK" || exit 1
adb logcat -c
klavyeyi_kapat() {  # açık ekran klavyesi alttaki öğeleri örter: üst başlığın boş yerine dokunmak kutudan odağı alır, klavye kapanır
  local B; B=$(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1)
  adb shell input tap $(( ${B%x*} / 2 )) $(( ${B#*x} * 8 / 100 )); sleep 1
}
dokun_sabit() {  # kaydırmadan dokunur (alt menü gibi sabit öğeler için)
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb pull /sdcard/ui.xml deneme/ui.xml >/dev/null 2>&1
  local s; s=$(grep -o "<node [^>]*$1[^>]*>" deneme/ui.xml | head -1 | grep -o 'bounds="[^"]*"' | grep -oE '[0-9]+' | tr '\n' ' ')
  if [ -z "$s" ]; then echo "ekranda bulunamadı: $1"; return 1; fi
  set -- $s; adb shell input tap $(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 )); sleep 2
}
dokun() {  # ekranda verilen özniteliği taşıyan ilk öğeye dokunur: dokun 'text="[^"]*Ayarlar"' (düğme yazıları simgeyle başlar)
  klavyeyi_kapat
  local H; H=$(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1 | cut -dx -f2)
  local ust=$(( H * 12 / 100 )) alt=$(( H * 82 / 100 )) k s y
  for k in 1 2 3 4 5 6 7 8; do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb pull /sdcard/ui.xml deneme/ui.xml >/dev/null 2>&1
    s=$(grep -o "<node [^>]*$1[^>]*>" deneme/ui.xml | head -1 | grep -o 'bounds="[^"]*"' | grep -oE '[0-9]+' | tr '\n' ' ')
    if [ -z "$s" ]; then echo "ekranda bulunamadı: $1"; return 1; fi
    set -- "$1" $s
    y=$(( ($3 + $5) / 2 ))
    # Öğe görünür alanın (üst başlık ile alt menü arası) dışındaysa önce kaydır
    if [ "$5" -le "$3" ] || [ "$y" -ge "$alt" ]; then adb shell input swipe 300 $(( H * 70 / 100 )) 300 $(( H * 40 / 100 )) 400; sleep 1; continue; fi
    if [ "$y" -le "$ust" ]; then adb shell input swipe 300 $(( H * 40 / 100 )) 300 $(( H * 70 / 100 )) 400; sleep 1; continue; fi
    adb shell input tap $(( ($2 + $4) / 2 )) $y
    sleep 2
    return 0
  done
  echo "görünür alana getirilemedi: $1"; return 1
}
adb shell monkey -p io.github.usah.macgunu -c android.intent.category.LAUNCHER 1 >/dev/null
sonuc=1
for i in $(seq 1 12); do
  sleep 10
  adb shell uiautomator dump /sdcard/ekran.xml >/dev/null 2>&1 && adb pull /sdcard/ekran.xml deneme/ekran.xml >/dev/null 2>&1 || continue
  # Emülatörde ara sıra sistem uygulaması "yanıt vermiyor" penceresi çıkar: kapatıp uygulamayı yeniden aç
  if grep -q "isn't responding" deneme/ekran.xml; then
    echo "deneme $i: sistem 'yanıt vermiyor' penceresi kapatılıyor"
    dokun_sabit 'text="Close app"' || dokun_sabit 'text="Wait"' || adb shell input keyevent 4
    adb shell monkey -p io.github.usah.macgunu -c android.intent.category.LAUNCHER 1 >/dev/null
    continue
  fi
  # Ekrandaki metinler (WebView içeriği erişilebilirlik ağacından okunur)
  grep -o 'text="[^"]*"' deneme/ekran.xml | sed 's/^text="//; s/"$//' | grep -v '^$' > deneme/ekran.txt || true
  saatler=$(grep -cE '^([0-2][0-9]:[0-5][0-9]|MS|İY|[0-9]+.) ' deneme/ekran.txt || true)
  echo "deneme $i: ekranda $(wc -l < deneme/ekran.txt) metin, $saatler maç"
  if grep -qE 'alınamadı|güncellenemedi' deneme/ekran.txt; then echo "HATA MESAJI EKRANDA:"; grep -E 'alınamadı|güncellenemedi' deneme/ekran.txt; sonuc=1; break; fi
  if [ "$saatler" -ge 3 ]; then sonuc=0; break; fi
  # Maç olmayan günlerde boş liste de geçerli bir sonuçtur (veri alınmış, gösterilecek maç yok)
  if grep -q 'Bugün maç yok' deneme/ekran.txt && grep -q 'Son güncelleme' deneme/ekran.txt; then echo 'bugün açık liglerde maç yok, veri alındı'; sonuc=0; break; fi
done

# ---- Arka plan gol bildirimi: canlı oynayan bir takımı favori yap, bildirimi aç, yerel parçaların çalıştığını doğrula ----
PAKET=io.github.usah.macgunu
gol=0
if [ "$sonuc" = 0 ]; then
  GUN=$(TZ=Europe/Istanbul date +%F)
  TAKIM=$(curl -s "https://www.mackolik.com/perform/p0/ajax/components/competition/livescores/json?sports%5B%5D=Soccer&matchDate=$GUN" \
    | jq -r '[.data.matches[] | select(.state == "live") | .homeTeam.name | select(test("^[A-Za-z0-9 .]{3,}$"))][0] // empty')
  echo "--- gol bildirimi denemesi · canlı takım: ${TAKIM:-yok}"
  adb shell pm grant $PAKET android.permission.POST_NOTIFICATIONS || true
  dokun_sabit 'text="[^"]*Ayarlar"' || gol=1
  if [ -n "$TAKIM" ] && dokun 'class="android.widget.EditText"'; then
    adb shell input text "$(echo "$TAKIM" | sed 's/ /%s/g')" && adb shell input keyevent 66 && sleep 2 || gol=1
  else
    TAKIM=""   # arama kutusuna ulaşılamadı ya da canlı maç yok: popüler bir takımla yalnızca kurulum denenir
    dokun 'text="[^"]*+ Galatasaray"' || gol=1
  fi
  dokun 'text="[^"]*Favori takım golünde bildirim[^"]*"' || gol=1
  sleep 3
  dokun 'text="[^"]*Deneme bildirimi gönder"' || gol=1
  sleep 25   # planlama isteği + alarm + servisin ilk turu
  adb shell dumpsys jobscheduler > deneme/is.txt 2>&1
  adb shell dumpsys notification --noredact > deneme/bildirim.txt 2>&1
  adb shell dumpsys activity services $PAKET > deneme/servis.txt 2>&1
  adb shell dumpsys alarm > deneme/alarm.txt 2>&1
  adb logcat -d -s MacGunuGol > deneme/gol-gunluk.txt 2>&1 || true
  if grep -q "JOB #.*$PAKET/.GolPlanlayici" deneme/is.txt || grep -q "$PAKET/.GolPlanlayici" deneme/is.txt; then echo "planlayıcı işi kurulu"; else echo "HATA: planlayıcı işi kurulmadı"; gol=1; fi
  if grep -q "GOL! (deneme)" deneme/bildirim.txt; then echo "deneme bildirimi gösterildi"; else echo "HATA: deneme bildirimi yok"; gol=1; fi
  if [ -n "$TAKIM" ]; then
    if grep -q "GolServisi" deneme/servis.txt; then echo "maç izleme servisi çalışıyor ($TAKIM)"; else echo "HATA: canlı favori maç varken servis çalışmıyor"; gol=1; fi
    grep -o "Maç Günü · gol bildirimi[^,]*" deneme/bildirim.txt | head -2 || true
  fi
  echo "--- MacGunuGol günlüğü"; cat deneme/gol-gunluk.txt | tail -15
  pidof_sonuc=$(adb shell pidof $PAKET || true)
  [ -z "$pidof_sonuc" ] && ! grep -q GolServisi deneme/servis.txt && { echo "HATA: uygulama kapanmış (çökme?)"; gol=1; }
  adb logcat -d | grep -A15 "FATAL EXCEPTION" | head -40 > deneme/cokme.txt || true
  [ -s deneme/cokme.txt ] && { echo "--- ÇÖKME"; cat deneme/cokme.txt; gol=1; }
  [ "$gol" = 0 ] || sonuc=1
fi
adb exec-out screencap -p > deneme/ekran.png
adb logcat -d | grep -iE 'Capacitor|chromium|Console' | tail -200 > deneme/gunluk.txt || true
echo "--- ekran metni (ilk 40 satır)"; head -40 deneme/ekran.txt
echo "--- günlük (son 30 satır)"; tail -30 deneme/gunluk.txt
exit $sonuc
