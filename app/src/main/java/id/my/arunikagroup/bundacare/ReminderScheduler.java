package id.my.arunikagroup.bundacare;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/**
 * Penjadwal pengingat BundaCare (vitamin harian, gerakan bayi TM3, agenda kontrol).
 * Konfigurasi dikirim dari WebView sebagai JSON dan disimpan agar bisa
 * dijadwalkan ulang setelah HP restart (BootReceiver).
 */
public class ReminderScheduler {

    static final String PREFS = "bundacare_reminders";
    static final String KEY_JSON = "config_json";
    static final String KEY_IDS = "scheduled_ids";
    static final String EXTRA_TITLE = "title";
    static final String EXTRA_BODY = "body";
    static final String EXTRA_ID = "notif_id";

    public static void saveAndSchedule(Context context, String json) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putString(KEY_JSON, json).apply();
        scheduleAll(context);
    }

    public static void scheduleAll(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String json = prefs.getString(KEY_JSON, null);
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;

        // Batalkan jadwal lama
        String oldIds = prefs.getString(KEY_IDS, "");
        if (oldIds != null && !oldIds.isEmpty()) {
            for (String part : oldIds.split(",")) {
                try {
                    int id = Integer.parseInt(part.trim());
                    alarms.cancel(pendingIntent(context, id, "", ""));
                } catch (Exception ignored) { }
            }
        }
        if (json == null) return;

        StringBuilder ids = new StringBuilder();
        try {
            JSONObject root = new JSONObject(json);

            JSONArray daily = root.optJSONArray("daily");
            if (daily != null) {
                for (int i = 0; i < daily.length(); i++) {
                    JSONObject item = daily.getJSONObject(i);
                    int id = item.optInt("id", 100 + i);
                    Calendar when = Calendar.getInstance();
                    when.set(Calendar.HOUR_OF_DAY, item.optInt("hour", 8));
                    when.set(Calendar.MINUTE, item.optInt("minute", 0));
                    when.set(Calendar.SECOND, 0);
                    when.set(Calendar.MILLISECOND, 0);
                    if (when.getTimeInMillis() <= System.currentTimeMillis()) {
                        when.add(Calendar.DAY_OF_YEAR, 1);
                    }
                    alarms.setInexactRepeating(
                            AlarmManager.RTC_WAKEUP,
                            when.getTimeInMillis(),
                            AlarmManager.INTERVAL_DAY,
                            pendingIntent(context, id,
                                    item.optString("title", "BundaCare"),
                                    item.optString("body", "")));
                    if (ids.length() > 0) ids.append(',');
                    ids.append(id);
                }
            }

            JSONArray once = root.optJSONArray("once");
            if (once != null) {
                for (int i = 0; i < once.length(); i++) {
                    JSONObject item = once.getJSONObject(i);
                    int id = item.optInt("id", 1000 + i);
                    long epoch = item.optLong("epochMillis", 0);
                    if (epoch <= System.currentTimeMillis()) continue;
                    alarms.setAndAllowWhileIdle(
                            AlarmManager.RTC_WAKEUP,
                            epoch,
                            pendingIntent(context, id,
                                    item.optString("title", "BundaCare"),
                                    item.optString("body", "")));
                    if (ids.length() > 0) ids.append(',');
                    ids.append(id);
                }
            }
        } catch (Exception ignored) { }

        prefs.edit().putString(KEY_IDS, ids.toString()).apply();
    }

    private static PendingIntent pendingIntent(Context context, int id, String title, String body) {
        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.putExtra(EXTRA_ID, id);
        intent.putExtra(EXTRA_TITLE, title);
        intent.putExtra(EXTRA_BODY, body);
        return PendingIntent.getBroadcast(
                context, id, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
