package io.github.usah.macgunu;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;

import java.util.List;

/** Favori takımın maçı sürerken çalışan ön plan servisi: 45 sn'de bir skoru kontrol eder, maç bitince kapanır. */
public class GolServisi extends Service {
    private static final int TAKIP_KIMLIGI = 4243;
    private static final long EN_UZUN = 5 * 60 * GolCekirdek.DAKIKA;

    private HandlerThread isParcacigi;
    private Handler isleyici;
    private PowerManager.WakeLock kilit;
    private long baslangic;
    private int hataSayisi;
    private boolean calisiyor;

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        GolCekirdek.kanallariKur(this);
        Notification n = takipBildirimi("Favori takımının maçı izleniyor");
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(TAKIP_KIMLIGI, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(TAKIP_KIMLIGI, n);
        } catch (Exception e) {
            Log.w(GolCekirdek.ETIKET, "Ön plan servisi başlatılamadı: " + e);
            stopSelf();
            return START_NOT_STICKY;
        }
        if (!calisiyor) {
            calisiyor = true;
            baslangic = System.currentTimeMillis();
            kilit = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "MacGunu:golNobeti");
            kilit.setReferenceCounted(false);
            kilit.acquire(EN_UZUN + 10 * GolCekirdek.DAKIKA);
            isParcacigi = new HandlerThread("gol-nobeti");
            isParcacigi.start();
            isleyici = new Handler(isParcacigi.getLooper());
            isleyici.post(this::tur);
        }
        return START_NOT_STICKY;
    }

    private void tur() {
        long simdi = System.currentTimeMillis();
        if (!GolCekirdek.acikMi(this) || simdi - baslangic > EN_UZUN) { bitir(); return; }
        boolean devam;
        long aralik = GolCekirdek.CANLI_ARALIK;
        try {
            List<GolCekirdek.Mac> maclar = GolCekirdek.favoriMaclar(this, GolCekirdek.izlenecekGunler(simdi, false));
            GolCekirdek.golleriKontrolEt(this, maclar);
            GolCekirdek.Mac gosterilen = null;
            devam = false;
            for (GolCekirdek.Mac m : maclar) {
                if (!GolCekirdek.izlenmeli(m, simdi)) continue;
                devam = true;
                if (gosterilen == null || "canli".equals(m.durum)) gosterilen = m;
            }
            if (gosterilen != null) takipGuncelle(gosterilen);
            hataSayisi = 0;
        } catch (Exception e) {
            Log.w(GolCekirdek.ETIKET, "Skor alınamadı: " + e.getMessage());
            hataSayisi++;
            aralik = GolCekirdek.DAKIKA;
            devam = hataSayisi < 30;   // yarım saat boyunca hiç veri gelmezse bırak, planlayıcı yeniden dener
        }
        if (!devam) { bitir(); return; }
        isleyici.postDelayed(this::tur, aralik);
    }

    /** Sıradaki favori maç için alarm kurup kapanır. */
    private void bitir() {
        GolCekirdek.planla(this);
        stopSelf();
    }

    private Notification takipBildirimi(String metin) {
        return new Notification.Builder(this, GolCekirdek.KANAL_TAKIP)
                .setSmallIcon(R.drawable.ic_stat_gol)
                .setContentTitle("Maç Günü · gol bildirimi")
                .setContentText(metin)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(GolCekirdek.uygulamayiAc(this))
                .build();
    }

    private void takipGuncelle(GolCekirdek.Mac m) {
        String metin = "canli".equals(m.durum) && m.evSkor >= 0 && m.depSkor >= 0
                ? m.ev + " " + m.evSkor + "-" + m.depSkor + " " + m.dep
                : m.ev + " - " + m.dep + " · birazdan başlıyor";
        getSystemService(NotificationManager.class).notify(TAKIP_KIMLIGI, takipBildirimi(metin));
    }

    @Override
    public void onDestroy() {
        if (isleyici != null) isleyici.removeCallbacksAndMessages(null);
        if (isParcacigi != null) isParcacigi.quitSafely();
        if (kilit != null && kilit.isHeld()) kilit.release();
        calisiyor = false;
        super.onDestroy();
    }
}
