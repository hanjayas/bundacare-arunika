package id.my.arunikagroup.bundacare;

import android.appwidget.AppWidgetManager;
import android.content.Context;

/** Widget Gerakan Bayi varian lebar 4x2. */
public class KickWidgetWideProvider extends KickWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            manager.updateAppWidget(id, WidgetState.kickViews(context, true));
        }
    }
}
