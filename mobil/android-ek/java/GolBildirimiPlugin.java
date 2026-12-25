package io.github.usah.macgunu;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** Web sayfasından çağrılan köprü: window.Capacitor.nativePromise('GolBildirimi', ...) */
@CapacitorPlugin(name = "GolBildirimi", permissions = {
        @Permission(alias = "bildirim", strings = { Manifest.permission.POST_NOTIFICATIONS })
})
public class GolBildirimiPlugin extends Plugin {

    /** { acik, favoriler: [ad], takimlar: [Maçkolik takım kimliği] } */
    @PluginMethod
    public void ayarla(PluginCall call) {
        Context c = getContext().getApplicationContext();
        boolean acik = Boolean.TRUE.equals(call.getBoolean("acik", false));
        JSArray favoriler = call.getArray("favoriler", new JSArray());
        JSArray takimlar = call.getArray("takimlar", new JSArray());
        GolCekirdek.ayarlar(c).edit()
                .putBoolean("acik", acik)
                .putString("favoriler", favoriler.toString())
                .putString("takimlar", takimlar.toString())
                .apply();
        try {
            if (acik) {
                GolCekirdek.periyodikIsKur(c);
                new Thread(() -> GolCekirdek.planla(c), "gol-planla").start();
            } else {
                GolCekirdek.iptal(c);
            }
        } catch (RuntimeException e) {  // eklenti hatası uygulamayı kapatmasın, sayfaya bildirilsin
            call.reject("Arka plan takibi kurulamadı: " + e.getMessage());
            return;
        }
        JSObject r = new JSObject();
        r.put("acik", acik);
        call.resolve(r);
    }

    @PluginMethod
    public void izinIste(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("bildirim") == PermissionState.GRANTED) { izinSonucu(call); return; }
        requestPermissionForAlias("bildirim", call, "izinSonucu");
    }

    @PermissionCallback
    private void izinSonucu(PluginCall call) {
        JSObject r = new JSObject();
        r.put("izin", GolCekirdek.bildirimIzniVar(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void deneme(PluginCall call) {
        if (!GolCekirdek.bildirimIzniVar(getContext())) { call.reject("Bildirim izni yok"); return; }
        try {
            GolCekirdek.bildirimGoster(getContext(), 4244, "⚽ GOL! (deneme)",
                    "Bildirimler çalışıyor. Favori takımın gol atınca böyle bir bildirim gelecek.", "Maç Günü");
        } catch (RuntimeException e) {
            call.reject("Bildirim gösterilemedi: " + e.getMessage());
            return;
        }
        call.resolve();
    }

    /** Pil kısıtlamasından muaf tutulmak için sistem penceresini açar (bazı telefonlar arka plan işini geciktirir). */
    @PluginMethod
    public void pilAyari(PluginCall call) {
        Context c = getContext();
        JSObject r = new JSObject();
        PowerManager pm = c.getSystemService(PowerManager.class);
        if (pm.isIgnoringBatteryOptimizations(c.getPackageName())) { r.put("muaf", true); call.resolve(r); return; }
        try {
            getActivity().startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + c.getPackageName())));
        } catch (Exception e) {
            try {
                getActivity().startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
            } catch (Exception e2) {
                call.reject("Pil ayarları açılamadı");
                return;
            }
        }
        r.put("muaf", false);
        call.resolve(r);
    }
}
