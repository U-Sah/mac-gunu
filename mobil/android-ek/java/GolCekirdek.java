package io.github.usah.macgunu;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Arka plan gol bildiriminin çekirdeği. Kurallar masaustu/nobetci.cjs ile aynıdır:
 * Maçkolik'in günlük listesinden favori takımın maçları bulunur, skor artınca bildirim gönderilir.
 */
final class GolCekirdek {
    static final String ETIKET = "MacGunuGol";
    static final String MACKOLIK = "https://www.mackolik.com/perform/p0/ajax/components/competition/livescores/json?sports%5B%5D=Soccer&matchDate=";
    static final ZoneId TSI = ZoneId.of("Europe/Istanbul");
    static final long DAKIKA = 60_000L;
    static final long CANLI_ARALIK = 45_000L;
    static final String KANAL_GOL = "gol";
    static final String KANAL_TAKIP = "takip";
    static final int IS_KIMLIGI = 4242;
    static final String EYLEM_BASLAT = "io.github.usah.macgunu.GOL_NOBETI_BASLAT";
    private static final Pattern ALT_TAKIM = Pattern.compile("(^| )(u ?\\d{2}|kadin|kadinlar|women|woman|w|ii|b|reserves?|youth|genc|altyapi|akademi)( |$)");
    private static final Locale TR = Locale.forLanguageTag("tr-TR");

    private GolCekirdek() {}

    static final class Mac {
        String id = "", ev = "?", dep = "?", lig = "", durum = "once";
        long baslama;
        boolean iptal;
        int evSkor = -1, depSkor = -1;
    }

    // ---------- Ayarlar ----------
    static SharedPreferences ayarlar(Context c) { return c.getSharedPreferences("mac_gunu_gol", Context.MODE_PRIVATE); }
    static boolean acikMi(Context c) { return ayarlar(c).getBoolean("acik", false); }

    private static JSONArray diziOku(Context c, String anahtar) {
        try { return new JSONArray(ayarlar(c).getString(anahtar, "[]")); } catch (Exception e) { return new JSONArray(); }
    }
    static List<String> favoriler(Context c) {
        JSONArray d = diziOku(c, "favoriler");
        List<String> l = new ArrayList<>();
        for (int i = 0; i < d.length(); i++) { String n = normalize(d.optString(i)); if (!n.isEmpty()) l.add(n); }
        return l;
    }
    static Set<String> takimlar(Context c) {
        JSONArray d = diziOku(c, "takimlar");
        Set<String> s = new HashSet<>();
        for (int i = 0; i < d.length(); i++) { String k = d.optString(i); if (!k.isEmpty()) s.add(k); }
        return s;
    }

    // ---------- Ad eşleştirme ----------
    static String normalize(String ad) {
        if (ad == null) return "";
        String s = ad.toLowerCase(TR).replace('ı', 'i');
        s = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        s = s.replaceAll("[^a-z0-9 ]", " ").replaceAll("\\s+", " ").trim();
        return s.equals("turkey") ? "turkiye" : s;
    }
    /** "Galatasaray" favorisi "Galatasaray SK" ile eşleşir; gençlik, kadın ve B takımlarıyla eşleşmez. */
    static boolean adEslesir(String ad, List<String> favoriler) {
        String t = normalize(ad);
        if (t.isEmpty()) return false;
        for (String n : favoriler) {
            if (n.isEmpty()) continue;
            if (t.equals(n)) return true;
            String kalan = t.startsWith(n + " ") ? t.substring(n.length() + 1) : n.startsWith(t + " ") ? n.substring(t.length() + 1) : null;
            if (kalan != null && !ALT_TAKIM.matcher(kalan).find()) return true;
        }
        return false;
    }

    // ---------- Veri ----------
    static String tsiGun(long ms, int ekle) { return Instant.ofEpochMilli(ms).atZone(TSI).toLocalDate().plusDays(ekle).toString(); }

    /** Bugün; 04:00'e kadar dün, 23:00'ten sonra (ya da planlamada her zaman) yarın da. */
    static List<String> izlenecekGunler(long simdi, boolean yarinDa) {
        int saat = Instant.ofEpochMilli(simdi).atZone(TSI).getHour();
        List<String> g = new ArrayList<>();
        if (saat < 4) g.add(tsiGun(simdi, -1));
        g.add(tsiGun(simdi, 0));
        if (yarinDa || saat >= 23) g.add(tsiGun(simdi, 1));
        return g;
    }

    static JSONObject gunuGetir(String gun) throws Exception {
        HttpURLConnection b = (HttpURLConnection) new URL(MACKOLIK + gun).openConnection();
        b.setConnectTimeout(15_000);
        b.setReadTimeout(20_000);
        b.setRequestProperty("User-Agent", "MacGunu/1 (Android; gol bildirimi)");
        b.setRequestProperty("Accept", "application/json");
        try {
            int kod = b.getResponseCode();
            if (kod != 200) throw new Exception("HTTP " + kod);
            StringBuilder sb = new StringBuilder();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(b.getInputStream(), StandardCharsets.UTF_8))) {
                char[] tampon = new char[8192];
                int n;
                while ((n = r.read(tampon)) > 0) sb.append(tampon, 0, n);
            }
            JSONObject j = new JSONObject(sb.toString());
            if (!"success".equals(j.optString("status"))) throw new Exception("Maçkolik yanıtı geçersiz");
            return j.getJSONObject("data");
        } finally {
            b.disconnect();
        }
    }

    private static int skorSayisi(JSONObject skor, String alan) {
        if (skor == null || skor.isNull(alan)) return -1;
        String v = skor.optString(alan, "");
        if (v.isEmpty()) return -1;
        try { return (int) Double.parseDouble(v); } catch (NumberFormatException e) { return -1; }
    }

    static List<Mac> favoriMaclar(Context c, List<String> gunler) throws Exception {
        List<String> fav = favoriler(c);
        Set<String> tak = takimlar(c);
        List<Mac> sonuc = new ArrayList<>();
        if (fav.isEmpty() && tak.isEmpty()) return sonuc;
        for (String gun : gunler) {
            JSONObject veri = gunuGetir(gun);
            JSONObject ligler = veri.optJSONObject("competitions");
            JSONObject maclar = veri.optJSONObject("matches");
            if (maclar == null) continue;
            Iterator<String> it = maclar.keys();
            while (it.hasNext()) {
                JSONObject m = maclar.optJSONObject(it.next());
                if (m == null) continue;
                JSONObject ev = m.optJSONObject("homeTeam"), dep = m.optJSONObject("awayTeam");
                if (ev == null || dep == null) continue;
                boolean evFav = tak.contains(ev.optString("id")) || adEslesir(ev.optString("name"), fav);
                boolean depFav = tak.contains(dep.optString("id")) || adEslesir(dep.optString("name"), fav);
                if (!evFav && !depFav) continue;
                Mac x = new Mac();
                x.id = m.optString("id");
                x.ev = ev.optString("name", "?");
                x.dep = dep.optString("name", "?");
                x.baslama = m.optLong("mstUtc", 0);
                String st = m.optString("state");
                x.durum = "live".equals(st) ? "canli" : "post".equals(st) ? "bitti" : "once";
                x.iptal = m.optString("substate").toLowerCase(Locale.ROOT).matches(".*(postponed|cancel|abandon|suspend).*");
                JSONObject skor = m.optJSONObject("score");
                x.evSkor = skorSayisi(skor, "home");
                x.depSkor = skorSayisi(skor, "away");
                JSONObject lig = ligler != null ? ligler.optJSONObject(m.optString("competitionId")) : null;
                if (lig != null) {
                    JSONObject ulke = lig.optJSONObject("country");
                    x.lig = ((ulke != null ? ulke.optString("name") + " " : "") + lig.optString("name")).trim();
                }
                sonuc.add(x);
            }
        }
        return sonuc;
    }

    /** Maç sürüyor ya da 10 dk içinde başlıyor (veya gecikmeli başlıyor) mu? */
    static boolean izlenmeli(Mac m, long simdi) {
        if (m.iptal || "bitti".equals(m.durum)) return false;
        if ("canli".equals(m.durum)) return true;
        long kalan = m.baslama - simdi;
        return kalan <= 10 * DAKIKA && kalan > -60 * DAKIKA;
    }

    /**
     * Skor artışlarını bulup bildirir. İlk kez görülen maçtaki eski goller bildirilmez;
     * başlamadan önce görülen maç 0-0 kabul edilir.
     */
    static void golleriKontrolEt(Context c, List<Mac> maclar) {
        SharedPreferences p = ayarlar(c);
        JSONObject onceki;
        try { onceki = new JSONObject(p.getString("skorlar", "{}")); } catch (Exception e) { onceki = new JSONObject(); }
        JSONObject yeni = new JSONObject();
        try {
            for (Mac m : maclar) {
                JSONArray eski = onceki.optJSONArray(m.id);
                if ("once".equals(m.durum)) { yeni.put(m.id, eski != null ? eski : new JSONArray().put(0).put(0)); continue; }
                if (m.evSkor < 0 || m.depSkor < 0) { if (eski != null) yeni.put(m.id, eski); continue; }
                yeni.put(m.id, new JSONArray().put(m.evSkor).put(m.depSkor));
                if (eski == null) continue;
                boolean evArtti = m.evSkor > eski.optInt(0), depArtti = m.depSkor > eski.optInt(1);
                if (!evArtti && !depArtti) continue;
                String atan = evArtti && depArtti ? null : evArtti ? m.ev : m.dep;
                bildirimGoster(c, ("gol-" + m.id).hashCode(), atan != null ? "⚽ GOL! " + atan : "⚽ GOL!",
                        m.ev + " " + m.evSkor + "-" + m.depSkor + " " + m.dep, m.lig);
            }
        } catch (Exception e) {
            Log.w(ETIKET, "Skor karşılaştırılamadı", e);
        }
        p.edit().putString("skorlar", yeni.toString()).apply();
    }

    // ---------- Bildirim ----------
    static void kanallariKur(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel gol = new NotificationChannel(KANAL_GOL, "Gol bildirimleri", NotificationManager.IMPORTANCE_HIGH);
        gol.setDescription("Favori takımının maçında gol olunca");
        NotificationChannel takip = new NotificationChannel(KANAL_TAKIP, "Maç takibi", NotificationManager.IMPORTANCE_LOW);
        takip.setDescription("Favori takımının maçı sürerken gösterilen izleme bildirimi");
        takip.setShowBadge(false);
        nm.createNotificationChannel(gol);
        nm.createNotificationChannel(takip);
    }
    static PendingIntent uygulamayiAc(Context c) {
        Intent i = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static boolean bildirimIzniVar(Context c) {
        return Build.VERSION.SDK_INT < 33
                || c.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }
    static void bildirimGoster(Context c, int kimlik, String baslik, String metin, String alt) {
        if (!bildirimIzniVar(c)) return;
        kanallariKur(c);
        Notification.Builder b = new Notification.Builder(c, KANAL_GOL)
                .setSmallIcon(R.drawable.ic_stat_gol)
                .setContentTitle(baslik)
                .setContentText(metin)
                .setAutoCancel(true)
                .setContentIntent(uygulamayiAc(c))
                .setCategory(Notification.CATEGORY_EVENT)
                .setShowWhen(true);
        if (alt != null && !alt.isEmpty()) b.setSubText(alt);
        c.getSystemService(NotificationManager.class).notify(kimlik, b.build());
    }

    // ---------- Zamanlama ----------
    private static PendingIntent baslatmaNiyeti(Context c) {
        Intent i = new Intent(c, GolAlici.class).setAction(EYLEM_BASLAT);
        return PendingIntent.getBroadcast(c, 1, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
    /** Tam zamanlı alarm: servis arka planda ancak böyle bir alarmla başlatılabilir (Android 12+). */
    static void alarmKur(Context c, long zaman) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = baslatmaNiyeti(c);
        try {
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, zaman, pi);
            else am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, zaman, pi);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, zaman, pi);
        }
        ayarlar(c).edit().putLong("sonrakiAlarm", zaman).apply();
    }
    static void alarmIptal(Context c) {
        c.getSystemService(AlarmManager.class).cancel(baslatmaNiyeti(c));
        ayarlar(c).edit().remove("sonrakiAlarm").apply();
    }
    /** Uygulama hiç açılmasa da fikstür 3 saatte bir yeniden planlanır (telefon yeniden başlasa da sürer). */
    static void periyodikIsKur(Context c) {
        JobInfo is = new JobInfo.Builder(IS_KIMLIGI, new ComponentName(c, GolPlanlayici.class))
                .setPeriodic(3 * 60 * DAKIKA)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .build();
        try {
            c.getSystemService(JobScheduler.class).schedule(is);
        } catch (RuntimeException e) {  // planlayıcı kurulamasa da uygulama çökmemeli; alarm yolu çalışmaya devam eder
            Log.w(ETIKET, "Planlayıcı işi kurulamadı: " + e.getMessage());
        }
    }
    static void iptal(Context c) {
        alarmIptal(c);
        c.getSystemService(JobScheduler.class).cancel(IS_KIMLIGI);
        c.stopService(new Intent(c, GolServisi.class));
    }

    /**
     * Bugünün ve yarının favori maçlarına bakar: süren ya da yaklaşan maç varsa nöbet servisini hemen,
     * yoksa ilk maçtan 3 dk önce başlatacak alarmı kurar. Ağ isteği yapar: ana iş parçacığında çağrılmamalı.
     */
    static void planla(Context c) {
        if (!acikMi(c)) { iptal(c); return; }
        long simdi = System.currentTimeMillis();
        try {
            List<Mac> maclar = favoriMaclar(c, izlenecekGunler(simdi, true));
            long enYakin = Long.MAX_VALUE;
            boolean hemen = false;
            for (Mac m : maclar) {
                if (izlenmeli(m, simdi)) { hemen = true; break; }
                if (!m.iptal && "once".equals(m.durum) && m.baslama > simdi) enYakin = Math.min(enYakin, m.baslama - 3 * DAKIKA);
            }
            if (hemen) alarmKur(c, simdi + 2_000);
            else if (enYakin != Long.MAX_VALUE) alarmKur(c, Math.max(simdi + 2_000, enYakin));
            else alarmIptal(c);
            Log.i(ETIKET, "Planlandı: " + maclar.size() + " favori maç, hemen=" + hemen);
        } catch (Exception e) {
            Log.w(ETIKET, "Planlanamadı: " + e.getMessage());
        }
    }
}
