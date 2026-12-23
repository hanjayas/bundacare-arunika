package id.my.arunikagroup.bundacare;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.Toast;

/** Widget layar utama: Kontraksi (mulai/selesai + stopwatch berjalan). */
public class ContractionWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            manager.updateAppWidget(id, WidgetState.contractionViews(context));
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (WidgetState.ACTION_CONTRACTION_TOGGLE.equals(intent.getAction())) {
            boolean active = WidgetState.toggleContraction(context);
            Toast.makeText(context,
                    active ? "Kontraksi dimulai — tarik napas, Bunda"
                            : "Kontraksi selesai, tercatat di BundaCare",
                    Toast.LENGTH_SHORT).show();
        }
    }
}
