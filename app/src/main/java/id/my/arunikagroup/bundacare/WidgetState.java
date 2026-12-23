package id.my.arunikagroup.bundacare;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.SystemClock;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * State bersama widget layar utama BundaCare.
 * Aplikasi (WebView) menyinkronkan hitungan gerakan & status kontraksi ke sini;
 * ketukan dari widget disimpan sebagai aksi tertunda lalu diterapkan aplikasi
 * saat dibuka/dilanjutkan, sehingga catatan tetap satu sumber kebenaran.
 */
public class WidgetState {

    static final String PREFS = "bundacare_widget";
    static final String ACTION_KICK_TAP = "id.my.arunikagroup.bundacare.ACTION_KICK_TAP";
    static final String ACTION_CONTRACTION_TOGGLE =
            "id.my.arunikagroup.bundacare.ACTION_CONTRACTION_TOGGLE";

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Dipanggil WebView setiap data berubah. */
    public static void syncFromApp(Context context, String json) {
        try {
            JSONObject root = new JSONObject(json);
            prefs(context).edit()
                    .putInt("kick_count", root.optInt("kickCount", 0))
                    .putInt("kick_week", root.optInt("gestWeek", 0))
                    .putBoolean("contraction_active", root.optBoolean("contractionActive", false))
                    .putLong("contraction_start", root.optLong("contractionStart", 0))
                    .apply();
        } catch (Exception ignored) { }
        updateAll(context);
    }

    /** Ketukan +1 dari widget Gerakan Bayi. */
    public static int recordKickTap(Context context) {
        SharedPreferences p = prefs(context);
        int pending = p.getInt("pending_kicks", 0) + 1;
        p.edit().putInt("pending_kicks", pending).apply();
        updateAll(context);
        return Math.min(10, p.getInt("kick_count", 0) + pending);
    }

    /** Mulai/selesai kontraksi dari widget. Mengembalikan status aktif baru. */
    public static boolean toggleContraction(Context context) {
        SharedPreferences p = prefs(context);
        boolean active = !p.getBoolean("contraction_active", false);
        long now = System.currentTimeMillis();
        String queue = p.getString("pending_contractions", "");
        queue = (queue == null || queue.isEmpty()) ? String.valueOf(now) : queue + "," + now;
        p.edit()
                .putBoolean("contraction_active", active)
                .putLong("contraction_start", active ? now : 0)
                .putString("pending_contractions", queue)
                .apply();
        updateAll(context);
        return active;
    }

    /** Diambil aplikasi saat dibuka; aksi tertunda dikosongkan. */
    public static String consumePendingActions(Context context) {
        SharedPreferences p = prefs(context);
        int pendingKicks = p.getInt("pending_kicks", 0);
        String queue = p.getString("pending_contractions", "");
        JSONArray contractions = new JSONArray();
        if (queue != null && !queue.isEmpty()) {
            for (String part : queue.split(",")) {
                try { contractions.put(Long.parseLong(part.trim())); } catch (Exception ignored) { }
            }
        }
        p.edit().putInt("pending_kicks", 0).putString("pending_contractions", "").apply();
        try {
            return new JSONObject()
                    .put("pendingKicks", pendingKicks)
                    .put("pendingContractions", contractions)
                    .toString();
        } catch (Exception e) {
            return "{\"pendingKicks\":0,\"pendingContractions\":[]}";
        }
    }

    public static void updateAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] kickIds = manager.getAppWidgetIds(new ComponentName(context, KickWidgetProvider.class));
        for (int id : kickIds) manager.updateAppWidget(id, kickViews(context));
        int[] contractionIds = manager.getAppWidgetIds(
                new ComponentName(context, ContractionWidgetProvider.class));
        for (int id : contractionIds) manager.updateAppWidget(id, contractionViews(context));
        int[] kickWideIds = manager.getAppWidgetIds(
                new ComponentName(context, KickWidgetWideProvider.class));
        for (int id : kickWideIds) manager.updateAppWidget(id, kickViews(context, true));
        int[] contractionWideIds = manager.getAppWidgetIds(
                new ComponentName(context, ContractionWidgetWideProvider.class));
        for (int id : contractionWideIds) {
            manager.updateAppWidget(id, contractionViews(context, true));
        }
    }

    static RemoteViews kickViews(Context context) { return kickViews(context, false); }

    static RemoteViews kickViews(Context context, boolean wide) {
        SharedPreferences p = prefs(context);
        int count = Math.min(10, p.getInt("kick_count", 0) + p.getInt("pending_kicks", 0));
        int week = p.getInt("kick_week", 0);
        RemoteViews views = new RemoteViews(context.getPackageName(),
                wide ? R.layout.widget_kick_wide : R.layout.widget_kick);
        views.setTextViewText(R.id.widget_kick_count, count + " / 10");
        views.setTextViewText(R.id.widget_kick_status,
                count >= 10 ? "Target tercapai, hebat Bunda!"
                        : count > 0 ? "Terus hitung sampai 10 ya"
                        : week >= 28 ? "Trimester 3, pantau si kecil"
                        : "Ketuk tiap si kecil bergerak");
        views.setTextViewText(R.id.widget_kick_button, wide ? "+1" : "+1 Gerakan");
        views.setOnClickPendingIntent(R.id.widget_kick_action,
                broadcastIntent(context, ACTION_KICK_TAP, 201));
        views.setOnClickPendingIntent(R.id.widget_kick_root, openAppIntent(context, 202));
        return views;
    }

    static RemoteViews contractionViews(Context context) {
        return contractionViews(context, false);
    }

    static RemoteViews contractionViews(Context context, boolean wide) {
        SharedPreferences p = prefs(context);
        boolean active = p.getBoolean("contraction_active", false);
        long start = p.getLong("contraction_start", 0);
        RemoteViews views = new RemoteViews(context.getPackageName(),
                wide ? R.layout.widget_contraction_wide : R.layout.widget_contraction);
        if (active && start > 0) {
            long base = SystemClock.elapsedRealtime() - (System.currentTimeMillis() - start);
            views.setChronometer(R.id.widget_contraction_timer, base, null, true);
        } else {
            views.setChronometer(R.id.widget_contraction_timer,
                    SystemClock.elapsedRealtime(), null, false);
        }
        views.setTextViewText(R.id.widget_contraction_status,
                active ? "Tarik napas, Bunda" : "Siap mencatat");
        views.setTextViewText(R.id.widget_contraction_button,
                wide ? (active ? "■" : "▶") : (active ? "Selesai" : "Mulai"));
        views.setOnClickPendingIntent(R.id.widget_contraction_action,
                broadcastIntent(context, ACTION_CONTRACTION_TOGGLE, 203));
        views.setOnClickPendingIntent(R.id.widget_contraction_root, openAppIntent(context, 204));
        return views;
    }

    private static PendingIntent broadcastIntent(Context context, String action, int code) {
        Intent intent = new Intent(context,
                ACTION_KICK_TAP.equals(action) ? KickWidgetProvider.class
                        : ContractionWidgetProvider.class);
        intent.setAction(action);
        return PendingIntent.getBroadcast(context, code, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent openAppIntent(Context context, int code) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(context, code, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
