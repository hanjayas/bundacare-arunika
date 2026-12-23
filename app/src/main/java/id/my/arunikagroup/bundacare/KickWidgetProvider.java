package id.my.arunikagroup.bundacare;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.Toast;

/** Widget layar utama: Gerakan Bayi (ketuk +1 tanpa membuka aplikasi). */
public class KickWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            manager.updateAppWidget(id, WidgetState.kickViews(context));
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (WidgetState.ACTION_KICK_TAP.equals(intent.getAction())) {
            int count = WidgetState.recordKickTap(context);
            Toast.makeText(context,
                    count >= 10 ? "10 gerakan tercapai, hebat Bunda!"
                            : "Gerakan tercatat (" + count + "/10)",
                    Toast.LENGTH_SHORT).show();
        }
    }
}
