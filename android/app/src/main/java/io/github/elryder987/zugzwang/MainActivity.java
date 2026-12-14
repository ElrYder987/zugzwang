package io.github.elryder987.zugzwang;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Zugzwang als Android-App: eine Hülle um die Live-Website. Die App lädt immer die aktuelle
 * Version von GitHub Pages, Updates der Website kommen also ohne neue APK an. Offline hilft der
 * Service Worker der Website. Daten gleichen sich über den Geräte-Sync der Website ab.
 */
public class MainActivity extends Activity {
    static final String HOST = "elryder987.github.io";
    static final String BASE = "https://" + HOST + "/zugzwang/";
    static final String START = BASE + "#/today";
    static final int PAGE_COLOR = 0xFF262522;
    static final int PICK_FILE = 1;

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setFitsSystemWindows(true);
        root.setBackgroundColor(PAGE_COLOR);
        web = new WebView(this);
        web.setBackgroundColor(PAGE_COLOR);
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportMultipleWindows(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " ZugzwangApp/" + BuildConfig.VERSION_CODE);

        web.addJavascriptInterface(new Bridge(), "ZugzwangAndroid");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.setDownloadListener((url, ua, disposition, mime, length) -> openExternal(url));

        String pair = pairUrl(getIntent());
        if (pair != null) web.loadUrl(pair);
        else {
            if (state != null) web.restoreState(state);
            if (state == null || web.getUrl() == null) web.loadUrl(START);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String pair = pairUrl(intent);
        if (pair != null) web.loadUrl(pair);
    }

    /** zugzwang://connect?t=SCHLÜSSEL -> Website-Adresse, die das Gerät mit dem Sync verbindet. */
    static String pairUrl(Intent intent) {
        if (intent == null || intent.getData() == null) return null;
        Uri u = intent.getData();
        if (!"zugzwang".equals(u.getScheme()) || !"connect".equals(u.getHost())) return null;
        String t = u.getQueryParameter("t");
        if (t == null || !t.matches("[A-Za-z0-9_]{20,255}")) return null;
        return BASE + "#/koppeln/" + t;
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onPause() {
        // Der Website Bescheid geben, damit sie ihren Stand sofort abgleicht.
        web.evaluateJavascript("window.dispatchEvent(new Event('zugzwang-pause'))", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        web.evaluateJavascript("window.dispatchEvent(new Event('zugzwang-resume'))", null);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }

    void scanFailed(String message) {
        String msg = message.replace("\\", "").replace("'", "");
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('zugzwang-scan-failed', { detail: '" + msg + "' }))", null);
    }

    static boolean isOwn(Uri u) {
        String path = u.getPath() == null ? "" : u.getPath();
        return "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && path.startsWith("/zugzwang");
    }

    void openExternal(String url) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (ActivityNotFoundException ignored) {
            // Kein Browser installiert: nichts zu tun.
        }
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (isOwn(u)) return false;
            openExternal(u.toString());
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
            if (!req.isForMainFrame()) return;
            String html = "<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'>"
                + "<body style='background:#262522;color:#eee;font:16px/1.5 sans-serif;display:grid;place-items:center;height:90vh;text-align:center;margin:0'>"
                + "<div><h2 style='margin:0 0 8px'>Keine Verbindung</h2>"
                + "<p style='color:#bbb;margin:0 0 20px'>Zugzwang braucht beim ersten Start Internet.<br>Danach klappt vieles auch offline.</p>"
                + "<button onclick=\"location.href='" + START + "'\" style='font:600 16px sans-serif;padding:12px 22px;border:0;border-radius:10px;background:#81b64c;color:#fff'>Nochmal versuchen</button></div>";
            view.loadDataWithBaseURL(BASE, html, "text/html", "utf-8", null);
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            try {
                startActivityForResult(params.createIntent(), PICK_FILE);
                return true;
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                return false;
            }
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request == PICK_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            fileCallback = null;
            return;
        }
        super.onActivityResult(request, result, data);
    }

    /** Funktionen für die Website (window.ZugzwangAndroid). Nur die eigene Website wird in der App geladen. */
    private class Bridge {
        @JavascriptInterface
        public void openExternal(String url) {
            Uri u = Uri.parse(url);
            if ("https".equals(u.getScheme())) runOnUiThread(() -> MainActivity.this.openExternal(url));
        }

        /** Öffnet den QR-Scanner. Ein Kopplungs-Link vom PC wird direkt geladen, sonst meldet die App einen Fehler. */
        @JavascriptInterface
        public void scanQr() {
            runOnUiThread(() -> {
                GmsBarcodeScannerOptions opts = new GmsBarcodeScannerOptions.Builder()
                    .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
                    .build();
                GmsBarcodeScanning.getClient(MainActivity.this, opts).startScan()
                    .addOnSuccessListener(code -> {
                        String raw = code.getRawValue() == null ? "" : code.getRawValue().trim();
                        if (raw.startsWith(BASE) && raw.contains("#/koppeln/")) web.loadUrl(raw);
                        else scanFailed("Das ist nicht der QR-Code von Zugzwang. Am PC: Zahnrad, Geräte-Sync, Handy verbinden.");
                    })
                    .addOnCanceledListener(() -> scanFailed(""))
                    .addOnFailureListener(e -> scanFailed("Der Scanner startet nicht. Prüfe, ob die Google Play-Dienste aktuell sind, oder füge den Link unten ein."));
            });
        }

        @JavascriptInterface
        public int version() {
            return BuildConfig.VERSION_CODE;
        }

        @JavascriptInterface
        public String saveFile(String name, String mime, String text) {
            String safe = name.replaceAll("[^A-Za-z0-9._-]", "_");
            byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentResolver r = getContentResolver();
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, safe);
                    v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri uri = r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) return "";
                    try (OutputStream out = r.openOutputStream(uri)) {
                        if (out == null) return "";
                        out.write(bytes);
                    }
                } else {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    if (dir == null) return "";
                    try (FileOutputStream out = new FileOutputStream(new File(dir, safe))) {
                        out.write(bytes);
                    }
                }
                return safe;
            } catch (Exception e) {
                return "";
            }
        }
    }
}
