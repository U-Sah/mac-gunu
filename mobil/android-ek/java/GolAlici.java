package io.github.usah.macgunu;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

/** Alarm gelince nöbet servisini başlatır; telefon açılınca ya da uygulama güncellenince planı yeniden kurar. */
public class GolAlici extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent niyet) {
        String eylem = niyet.getAction();
        if (!GolCekirdek.acikMi(c) || eylem == null) return;
        if (GolCekirdek.EYLEM_BASLAT.equals(eylem)) {
            try { c.startForegroundService(new Intent(c, GolServisi.class)); }
            catch (Exception e) { Log.w(GolCekirdek.ETIKET, "Nöbet servisi başlatılamadı: " + e); }
            return;
        }
        if (!Intent.ACTION_BOOT_COMPLETED.equals(eylem) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(eylem)) return;
        PendingResult sonuc = goAsync();
        Context uygulama = c.getApplicationContext();
        new Thread(() -> {
            try {
                GolCekirdek.periyodikIsKur(uygulama);
                GolCekirdek.planla(uygulama);
            } finally {
                sonuc.finish();
            }
        }, "gol-acilis").start();
    }
}
