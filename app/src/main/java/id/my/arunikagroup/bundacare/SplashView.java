package id.my.arunikagroup.bundacare;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.view.View;

/**
 * Splashscreen BundaCare by Arunika Group.
 * Digambar native (canvas) agar ringan: gradasi rose-sage, hati berdenyut,
 * judul serif, tagline, dan credit Arunika Group di bawah.
 */
public class SplashView extends View {

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final long startTime = System.currentTimeMillis();
    private boolean running = true;

    public SplashView(Context context) {
        super(context);
        setClickable(true); // tahan sentuhan selama splash tampil
    }

    public void stop() {
        running = false;
    }

    private float dp(float value) {
        return value * getResources().getDisplayMetrics().density;
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        int w = getWidth();
        int h = getHeight();
        if (w == 0 || h == 0) return;
        float t = (System.currentTimeMillis() - startTime) / 1000f;

        // Latar gradasi lembut rose -> krem -> sage
        paint.setShader(new LinearGradient(0, 0, w * 0.35f, h,
                new int[]{0xFFFDECEF, 0xFFFFF8F3, 0xFFEAF4EE},
                new float[]{0f, 0.52f, 1f}, Shader.TileMode.CLAMP));
        canvas.drawRect(0, 0, w, h, paint);
        paint.setShader(null);

        // Cahaya dekoratif kanan atas (rose) dan kiri bawah (sage)
        paint.setShader(new RadialGradient(w * 1.02f, -h * 0.04f, w * 0.72f,
                0x66F59EB2, 0x00F59EB2, Shader.TileMode.CLAMP));
        canvas.drawRect(0, 0, w, h, paint);
        paint.setShader(new RadialGradient(-w * 0.08f, h * 1.02f, w * 0.78f,
                0x4D91C7AE, 0x0091C7AE, Shader.TileMode.CLAMP));
        canvas.drawRect(0, 0, w, h, paint);
        paint.setShader(null);

        float cx = w / 2f;
        float cy = h * 0.38f;

        // Muncul halus: skala + alpha 0.55 detik pertama
        float intro = Math.min(1f, t / 0.55f);
        float ease = 1f - (1f - intro) * (1f - intro);
        int alpha = (int) (255 * ease);

        // Denyut hati lembut (dua ketukan seperti detak)
        double beat = Math.pow(Math.max(0, Math.sin(t * 4.4)), 3) * 0.055
                + Math.pow(Math.max(0, Math.sin(t * 4.4 - 0.55)), 6) * 0.03;
        float pulse = 1f + (float) beat;

        canvas.save();
        canvas.translate(cx, cy);
        canvas.scale((0.92f + 0.08f * ease) * pulse, (0.92f + 0.08f * ease) * pulse);

        // Halo cincin di belakang lencana
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(dp(1.4f));
        paint.setColor(Color.argb((int) (70 * ease), 229, 115, 138));
        canvas.drawCircle(0, 0, dp(74), paint);
        paint.setColor(Color.argb((int) (42 * ease), 93, 152, 126));
        canvas.drawCircle(0, 0, dp(88), paint);
        paint.setStyle(Paint.Style.FILL);

        // Lencana gradasi rose membulat
        float badge = dp(58);
        paint.setShadowLayer(dp(18), 0, dp(10), Color.argb(90, 200, 85, 109));
        paint.setShader(new LinearGradient(-badge, -badge, badge, badge,
                new int[]{0xFFF6A9BC, 0xFFE5738A, 0xFFC8556D},
                new float[]{0f, 0.55f, 1f}, Shader.TileMode.CLAMP));
        paint.setAlpha(alpha);
        canvas.drawRoundRect(new RectF(-badge, -badge, badge, badge), dp(34), dp(34), paint);
        paint.setShader(null);
        paint.clearShadowLayer();

        // Kilau atas lencana
        paint.setColor(Color.argb((int) (52 * ease), 255, 255, 255));
        canvas.drawRoundRect(new RectF(-badge, -badge, badge, dp(2)), dp(34), dp(34), paint);

        // Hati putih
        paint.setColor(Color.argb(alpha, 255, 255, 255));
        canvas.drawPath(heartPath(dp(30)), paint);
        canvas.restore();

        // Judul
        paint.setTextAlign(Paint.Align.CENTER);
        paint.setTypeface(Typeface.create("serif", Typeface.BOLD));
        paint.setTextSize(dp(40));
        paint.setColor(Color.argb(alpha, 58, 42, 48));
        canvas.drawText("BundaCare Arunika", cx, cy + dp(128), paint);

        // Garis aksen kecil
        paint.setColor(Color.argb(alpha, 229, 115, 138));
        canvas.drawRoundRect(new RectF(cx - dp(26), cy + dp(142), cx + dp(26), cy + dp(146)),
                dp(2), dp(2), paint);

        // Tagline
        paint.setTypeface(Typeface.create("sans-serif", Typeface.NORMAL));
        paint.setTextSize(dp(13.5f));
        paint.setColor(Color.argb(alpha, 122, 101, 109));
        canvas.drawText("Pendamping Siklus Haid & Kehamilan", cx, cy + dp(172), paint);

        // Tiga titik loading berdenyut bergantian
        for (int i = 0; i < 3; i++) {
            double wave = Math.max(0, Math.sin(t * 4.2 - i * 0.65));
            float r = dp(3.2f) + dp(1.7f) * (float) wave;
            int dotAlpha = (int) ((90 + 165 * wave) * ease);
            paint.setColor(i == 1
                    ? Color.argb(dotAlpha, 93, 152, 126)
                    : Color.argb(dotAlpha, 229, 115, 138));
            canvas.drawCircle(cx + dp((i - 1) * 18), h * 0.78f, r, paint);
        }

        // Credit bawah
        paint.setTypeface(Typeface.create("sans-serif", Typeface.NORMAL));
        paint.setTextSize(dp(11));
        paint.setColor(Color.argb((int) (170 * ease), 122, 101, 109));
        canvas.drawText("by", cx, h - dp(58), paint);
        paint.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        paint.setTextSize(dp(15));
        paint.setColor(Color.argb(alpha, 180, 74, 96));
        canvas.drawText("Arunika Group", cx, h - dp(36), paint);

        if (running) postInvalidateDelayed(16);
    }

    private Path heartPath(float s) {
        Path path = new Path();
        path.moveTo(0, s * 0.92f);
        path.cubicTo(-s * 1.55f, -s * 0.12f, -s * 0.86f, -s * 1.18f, 0, -s * 0.42f);
        path.cubicTo(s * 0.86f, -s * 1.18f, s * 1.55f, -s * 0.12f, 0, s * 0.92f);
        path.close();
        return path;
    }
}
