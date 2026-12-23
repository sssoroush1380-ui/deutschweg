package app.deutschweg;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/** Shows the offline web app from the assets and gives it the few things a web page cannot do itself. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net", START = "https://" + HOST + "/index.html";
    private static final int SAVE = 1, OPEN = 2, MIC_WEB = 3, MIC_SPEECH = 4, NOTIFY = 5;
    private WebView web;
    private FrameLayout root;
    private PermissionRequest pendingMic;
    private String pendingSave;
    private SpeechRecognizer speech;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) { // keep clear of the system bars and the keyboard
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, in) -> {
                Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.addJavascriptInterface(new Bridge(), "DWNative");
        if (state == null || web.restoreState(state) == null) web.loadUrl(START);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

    @Override
    protected void onDestroy() {
        if (speech != null) speech.destroy();
        root.removeView(web);
        web.destroy();
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.__dwBack ? window.__dwBack() : false", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    private void js(String fn, String arg) { runOnUiThread(() -> web.evaluateJavascript("window." + fn + " && window." + fn + "(" + arg + ")", null)); }

    private boolean granted(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

    // --- files in the APK ---
    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        TYPES.put("html", "text/html"); TYPES.put("js", "text/javascript"); TYPES.put("css", "text/css"); TYPES.put("json", "application/json");
        TYPES.put("svg", "image/svg+xml"); TYPES.put("ogg", "audio/ogg"); TYPES.put("woff2", "font/woff2");
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            String path = u.getPath();
            if (HOST.equals(u.getHost()) && path != null) {
                String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
                try {
                    InputStream in = getAssets().open("www" + path);
                    return new WebResourceResponse(type == null ? "application/octet-stream" : type, type != null && type.startsWith("text") || "application/json".equals(type) ? "utf-8" : null, in);
                } catch (IOException e) { /* answered below */ }
            }
            // Nothing is ever loaded from the internet.
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            if (HOST.equals(u.getHost())) return false;
            if ("https".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { /* no browser */ }
            return true;
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public void onPermissionRequest(PermissionRequest r) {
            runOnUiThread(() -> {
                boolean mic = r.getResources().length == 1 && PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r.getResources()[0]);
                if (!mic || !HOST.equals(r.getOrigin().getHost())) r.deny();
                else if (granted(Manifest.permission.RECORD_AUDIO)) r.grant(r.getResources());
                else { if (pendingMic != null) pendingMic.deny(); pendingMic = r; requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC_WEB); }
            });
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] res) {
        boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
        if (code == MIC_WEB && pendingMic != null) { if (ok) pendingMic.grant(pendingMic.getResources()); else pendingMic.deny(); pendingMic = null; }
        else if (code == MIC_SPEECH) { if (ok) startSpeech(); else js("__dwSpeech", "null,'permission'"); }
    }

    // --- speech recognition by the phone's own speech service ---
    private void startSpeech() {
        if (speech != null) speech.destroy();
        speech = SpeechRecognizer.createSpeechRecognizer(this);
        speech.setRecognitionListener(new RecognitionListener() {
            @Override public void onResults(Bundle b) {
                ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                js("__dwSpeech", l == null || l.isEmpty() ? "null,'nomatch'" : JSONObject.quote(l.get(0)));
            }
            @Override public void onError(int e) { js("__dwSpeech", e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "null,'nomatch'" : "null,'error " + e + "'"); }
            @Override public void onReadyForSpeech(Bundle b) { }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onRmsChanged(float v) { }
            @Override public void onBufferReceived(byte[] b) { }
            @Override public void onEndOfSpeech() { }
            @Override public void onPartialResults(Bundle b) { }
            @Override public void onEvent(int i, Bundle b) { }
        });
        speech.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "de-DE").putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "de-DE")
                .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName()));
    }

    // --- backup files ---
    @Override
    protected void onActivityResult(int code, int result, Intent d) {
        super.onActivityResult(code, result, d);
        Uri u = result == RESULT_OK && d != null ? d.getData() : null;
        if (code == SAVE) {
            boolean ok = false;
            if (u != null && pendingSave != null) try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) { o.write(pendingSave.getBytes(StandardCharsets.UTF_8)); ok = true; } catch (IOException | RuntimeException e) { /* reported below */ }
            pendingSave = null;
            js("__dwSaved", String.valueOf(ok));
        } else if (code == OPEN && u != null) {
            try (InputStream in = getContentResolver().openInputStream(u)) {
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                byte[] buf = new byte[16384];
                for (int n; (n = in.read(buf)) > 0 && b.size() < 50_000_000; ) b.write(buf, 0, n);
                js("__dwImport", JSONObject.quote(b.toString("UTF-8")));
            } catch (IOException | RuntimeException e) { js("__dwImport", "''"); }
        }
    }

    /** Called from JavaScript as window.DWNative. */
    private class Bridge {
        @JavascriptInterface public boolean canListen() { return SpeechRecognizer.isRecognitionAvailable(MainActivity.this); }

        @JavascriptInterface public void listen() {
            runOnUiThread(() -> { if (granted(Manifest.permission.RECORD_AUDIO)) startSpeech(); else requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC_SPEECH); });
        }

        @JavascriptInterface public void save(String name, String json) {
            runOnUiThread(() -> {
                pendingSave = json;
                try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, name), SAVE); }
                catch (ActivityNotFoundException e) { pendingSave = null; js("__dwSaved", "false"); }
            });
        }

        @JavascriptInterface public void open() {
            runOnUiThread(() -> { try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), OPEN); } catch (ActivityNotFoundException e) { js("__dwImport", "''"); } });
        }

        /** time: "HH:MM", or empty to switch the reminder off. */
        @JavascriptInterface public void remind(String time) {
            runOnUiThread(() -> {
                Reminder.set(MainActivity.this, time);
                if (!time.isEmpty() && Build.VERSION.SDK_INT >= 33 && !granted(Manifest.permission.POST_NOTIFICATIONS)) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFY);
            });
        }

        @JavascriptInterface public void theme(boolean dark) {
            runOnUiThread(() -> {
                int c = Color.parseColor(dark ? "#0F161C" : "#EEF1F3");
                root.setBackgroundColor(c);
                if (Build.VERSION.SDK_INT >= 30) {
                    int m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    getWindow().setStatusBarColor(Color.TRANSPARENT);
                    getWindow().setNavigationBarColor(c);
                    WindowInsetsController w = getWindow().getInsetsController();
                    if (w != null) w.setSystemBarsAppearance(dark ? 0 : m, m);
                }
            });
        }
    }
}
