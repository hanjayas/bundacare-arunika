package id.my.arunikagroup.bundacare;

import android.appwidget.AppWidgetManager;
import android.content.Context;

/** Widget Kontraksi varian lebar 4x2. */
public class ContractionWidgetWideProvider extends ContractionWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            manager.updateAppWidget(id, WidgetState.contractionViews(context, true));
        }
    }
}
