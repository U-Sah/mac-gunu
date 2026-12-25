#!/usr/bin/env bash
# Emülatörde APK'yı kurar, açar ve maç verisinin gelip gelmediğini kontrol eder.
# Çıktılar (deneme/ klasörü): ekran görüntüsü, ekran metni, uygulama günlüğü.
set -u
APK="$1"
mkdir -p deneme
adb install -r "$APK" || exit 1
adb logcat -c
adb shell monkey -p io.github.usah.macgunu -c android.intent.category.LAUNCHER 1 >/dev/null
sonuc=1
for i in $(seq 1 12); do
  sleep 10
  adb shell uiautomator dump /sdcard/ekran.xml >/dev/null 2>&1 && adb pull /sdcard/ekran.xml deneme/ekran.xml >/dev/null 2>&1 || continue
  # Ekrandaki metinler (WebView içeriği erişilebilirlik ağacından okunur)
  grep -o 'text="[^"]*"' deneme/ekran.xml | sed 's/^text="//; s/"$//' | grep -v '^$' > deneme/ekran.txt || true
  saatler=$(grep -cE '^([0-2][0-9]:[0-5][0-9]|MS|İY|[0-9]+.) ' deneme/ekran.txt || true)
  echo "deneme $i: ekranda $(wc -l < deneme/ekran.txt) metin, $saatler maç"
  if grep -qE 'alınamadı|güncellenemedi' deneme/ekran.txt; then echo "HATA MESAJI EKRANDA:"; grep -E 'alınamadı|güncellenemedi' deneme/ekran.txt; sonuc=1; break; fi
  if [ "$saatler" -ge 3 ]; then sonuc=0; break; fi
  # Maç olmayan günlerde boş liste de geçerli bir sonuçtur (veri alınmış, gösterilecek maç yok)
  if grep -q 'Bugün maç yok' deneme/ekran.txt && grep -q 'Son güncelleme' deneme/ekran.txt; then echo 'bugün açık liglerde maç yok, veri alındı'; sonuc=0; break; fi
done
adb exec-out screencap -p > deneme/ekran.png
adb logcat -d | grep -iE 'Capacitor|chromium|Console' | tail -200 > deneme/gunluk.txt || true
echo "--- ekran metni (ilk 40 satır)"; head -40 deneme/ekran.txt
echo "--- günlük (son 30 satır)"; tail -30 deneme/gunluk.txt
exit $sonuc
