package id.my.arunikagroup.bundacare;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Message;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

/**
 * BundaCare by Arunika Group — WebView shell.
 * UI, CSS, dan font ter-bundle di assets (offline penuh, tanpa izin internet).
 * Data pengguna hanya di localStorage WebView perangkat ini.
 * Tautan eksternal (mis. Saweria) dibuka di browser bawaan HP.
 */
public class MainActivity extends Activity {

    private WebView webView;
    private SplashView splashView;
    private long splashShownAt;
    private boolean splashHidden;
    private ValueCallback<Uri[]> filePathCallback;
    private static final int FILE_CHOOSER_REQUEST = 1001;

    /** Jembatan kecil untuk ekspor cadangan JSON dan salin teks. */
    public class AndroidBridge {
        @JavascriptInterface
        public void copyText(String text) {
            ClipboardManager clipboard =
                    (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (clipboard != null) {
                clipboard.setPrimaryClip(ClipData.newPlainText("BundaCare", text));
            }
        }

        /** Laporan dokter: bagikan teks ringkas lewat share sheet. */
        @JavascriptInterface
        public void shareReport(String title, String text) {
            runOnUiThread(() -> {
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("text/plain");
                send.putExtra(Intent.EXTRA_SUBJECT, title);
                send.putExtra(Intent.EXTRA_TITLE, title);
                send.putExtra(Intent.EXTRA_TEXT, text);
                try {
                    startActivity(Intent.createChooser(send, "Bagikan laporan BundaCare"));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this,
                            "Tidak ada aplikasi untuk membagikan laporan.", Toast.LENGTH_SHORT).show();
                }
            });
        }

        /** Sinkronkan status ke widget layar utama. */
        @JavascriptInterface
        public void syncWidgetState(String json) {
            WidgetState.syncFromApp(MainActivity.this, json);
        }

        /** Ambil aksi tertunda dari widget (ketukan gerakan / kontraksi). */
        @JavascriptInterface
        public String consumeWidgetActions() {
            return WidgetState.consumePendingActions(MainActivity.this);
        }

        /** Sinkronkan pengingat notifikasi dari WebView ke AlarmManager. */
        @JavascriptInterface
        public void syncReminders(String json) {
            ReminderScheduler.saveAndSchedule(MainActivity.this, json);
        }

        /** Minta izin notifikasi (Android 13+) saat pengingat diaktifkan. */
        @JavascriptInterface
        public void requestNotificationPermission() {
            runOnUiThread(() -> {
                if (android.os.Build.VERSION.SDK_INT >= 33
                        && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                                != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(
                            new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 1002);
                }
            });
        }

        /** Getar halus untuk catat gerakan/kontraksi. */
        @JavascriptInterface
        public void vibrate(int millis) {
            try {
                android.os.Vibrator vibrator;
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S) {
                    android.os.VibratorManager manager = (android.os.VibratorManager)
                            getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                    vibrator = manager != null ? manager.getDefaultVibrator() : null;
                } else {
                    vibrator = (android.os.Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                }
                if (vibrator != null && vibrator.hasVibrator()) {
                    vibrator.vibrate(android.os.VibrationEffect.createOneShot(
                            Math.max(5, Math.min(120, millis)),
                            android.os.VibrationEffect.DEFAULT_AMPLITUDE));
                }
            } catch (Exception ignored) { }
        }

        /** Ekspor cadangan: bagikan JSON lewat share sheet (tanpa izin penyimpanan). */
        @JavascriptInterface
        public void shareText(String filename, String text) {
            runOnUiThread(() -> {
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("application/json");
                send.putExtra(Intent.EXTRA_SUBJECT, filename);
                send.putExtra(Intent.EXTRA_TITLE, filename);
                send.putExtra(Intent.EXTRA_TEXT, text);
                try {
                    startActivity(Intent.createChooser(send, "Simpan cadangan BundaCare"));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this,
                            "Tidak ada aplikasi untuk menyimpan cadangan.", Toast.LENGTH_SHORT).show();
                }
            });
        }
    }

    private void openExternal(String url) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (Exception e) {
            Toast.makeText(this, "Tidak ada browser untuk membuka tautan.", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().setStatusBarColor(Color.rgb(255, 246, 248));
        getWindow().setNavigationBarColor(Color.rgb(255, 246, 248));
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(255, 253, 251));

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(false);
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setTextZoom(100);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                hideSplashWhenReady();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith("http://") || url.startsWith("https://")) {
                    openExternal(url);
                    return true;
                }
                return false;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog,
                                          boolean isUserGesture, Message resultMsg) {
                // target="_blank" (tombol Saweria) -> browser bawaan HP
                WebView.HitTestResult result = view.getHitTestResult();
                String url = result != null ? result.getExtra() : null;
                if (url != null && (url.startsWith("http://") || url.startsWith("https://"))) {
                    openExternal(url);
                }
                return false;
            }

            /** Impor cadangan JSON: pemilih file bawaan Android. */
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_MIME_TYPES,
                        new String[]{"application/json", "text/plain", "*/*"});
                try {
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }
        });

        // Splashscreen di atas WebView; halaman dimuat di belakangnya.
        FrameLayout root = new FrameLayout(this);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        splashView = new SplashView(this);
        root.addView(splashView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        splashShownAt = System.currentTimeMillis();
        setContentView(root);
        webView.loadUrl("file:///android_asset/index.html");
        // Pengaman: splash tidak boleh menggantung kalau halaman gagal dimuat.
        root.postDelayed(this::hideSplashWhenReady, 3500);
    }

    /** Sembunyikan splash setelah halaman siap, minimal tampil 1,5 detik. */
    private void hideSplashWhenReady() {
        if (splashHidden || splashView == null) return;
        long elapsed = System.currentTimeMillis() - splashShownAt;
        long wait = Math.max(0, 1500 - elapsed);
        splashView.postDelayed(() -> {
            if (splashHidden || splashView == null) return;
            splashHidden = true;
            splashView.animate()
                    .alpha(0f)
                    .setDuration(380)
                    .withEndAction(() -> {
                        splashView.stop();
                        splashView.setVisibility(View.GONE);
                    })
                    .start();
        }, wait);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST && filePathCallback != null) {
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                results = new Uri[]{data.getData()};
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        // Tutup modal / kembali ke Beranda dulu; kalau sudah di Beranda, keluar aplikasi.
        webView.evaluateJavascript(
                "(window.__bundacareBack && window.__bundacareBack()) ? 'handled' : 'exit'",
                value -> {
                    if (value == null || value.contains("exit")) {
                        finish();
                    }
                });
    }

    @Override
    protected void onResume() {
        super.onResume();
        // Terapkan ketukan widget yang terjadi saat aplikasi tertutup.
        if (webView != null) {
            webView.evaluateJavascript(
                    "window.__consumeWidgetActions && window.__consumeWidgetActions()", null);
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
