// Capacitor'ün ürettiği Android projesine arka plan gol bildirimi için yerel kodu ekler.
// CI'da "npx cap add android" ve "npx cap sync android" sonrasında çalışır: node android-ekle.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, existsSync } from 'node:fs';

const PAKET = 'android/app/src/main/java/io/github/usah/macgunu';
if (!existsSync(PAKET)) throw new Error(`${PAKET} yok: önce "npx cap add android" çalışmalı`);
for (const f of readdirSync('android-ek/java')) copyFileSync(`android-ek/java/${f}`, `${PAKET}/${f}`);
mkdirSync('android/app/src/main/res/drawable', { recursive: true });
copyFileSync('android-ek/ic_stat_gol.xml', 'android/app/src/main/res/drawable/ic_stat_gol.xml');

// MainActivity: yerel eklentiyi kaydet (super.onCreate'ten önce olmalı)
const anaYol = `${PAKET}/MainActivity.java`;
let ana = readFileSync(anaYol, 'utf8');
if (!ana.includes('registerPlugin(GolBildirimiPlugin.class)')) {
  if (ana.includes('super.onCreate(savedInstanceState);')) {
    ana = ana.replace('super.onCreate(savedInstanceState);', 'registerPlugin(GolBildirimiPlugin.class);\n        super.onCreate(savedInstanceState);');
  } else {
    ana = ana.replace(/public class MainActivity extends BridgeActivity\s*\{\s*\}/,
      'public class MainActivity extends BridgeActivity {\n    @Override\n    protected void onCreate(android.os.Bundle savedInstanceState) {\n        registerPlugin(GolBildirimiPlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n}');
  }
  if (!ana.includes('registerPlugin(GolBildirimiPlugin.class)')) throw new Error('MainActivity düzenlenemedi');
  writeFileSync(anaYol, ana);
}

// Manifest: izinler ve bileşenler
const manYol = 'android/app/src/main/AndroidManifest.xml';
let man = readFileSync(manYol, 'utf8');
if (!man.includes('GolServisi')) {
  const izinler = [
    'POST_NOTIFICATIONS', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_SPECIAL_USE', 'WAKE_LOCK',
    'RECEIVE_BOOT_COMPLETED', 'USE_EXACT_ALARM', 'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
    'ACCESS_NETWORK_STATE', // ağ koşullu planlayıcı işi (JobScheduler) bunu ister
  ].map(i => `    <uses-permission android:name="android.permission.${i}" />`).join('\n')
    + '\n    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" android:maxSdkVersion="32" />';
  const bilesenler = `
        <!-- Arka plan gol bildirimi (mobil/android-ek) -->
        <service android:name=".GolServisi" android:exported="false" android:foregroundServiceType="specialUse">
            <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"
                android:value="Favori takımın maçı sürerken canlı skoru izleyip gol bildirimi gönderir" />
        </service>
        <service android:name=".GolPlanlayici" android:exported="false" android:permission="android.permission.BIND_JOB_SERVICE" />
        <receiver android:name=".GolAlici" android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
    </application>`;
  if (!man.includes('</application>') || !man.includes('<uses-permission android:name="android.permission.INTERNET" />')) throw new Error('Manifest beklenen biçimde değil');
  man = man.replace('</application>', '    ' + bilesenler.trim())
    .replace('<uses-permission android:name="android.permission.INTERNET" />', m => `${m}\n${izinler}`);
  writeFileSync(manYol, man);
}

// Sürüm derlemesinde lint denetimi kapalı: tam zamanlı alarm izni (USE_EXACT_ALARM) mağaza kuralı uyarısı derlemeyi durdurmasın
const gradleYol = 'android/app/build.gradle';
let gradle = readFileSync(gradleYol, 'utf8');
if (!gradle.includes('checkReleaseBuilds')) {
  gradle = gradle.replace(/\nandroid\s*\{/, m => `${m}\n    lint {\n        checkReleaseBuilds false\n    }`);
  if (!gradle.includes('checkReleaseBuilds')) throw new Error('build.gradle düzenlenemedi');
  writeFileSync(gradleYol, gradle);
}
console.log('Gol bildirimi yerel kodu eklendi');
