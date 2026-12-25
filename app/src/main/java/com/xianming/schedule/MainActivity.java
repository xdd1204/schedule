package com.xianming.schedule;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.webkit.JavascriptInterface;
import org.json.JSONObject;
import org.json.JSONArray;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private WebView webView;
    private boolean scanning;
    private boolean pageReady;
    private String pendingText;

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        setContentView(webView);
        webView.setOnApplyWindowInsetsListener((view, insets) -> {
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            } else {
                view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        webView.requestApplyInsets();
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setDefaultTextEncodingName("UTF-8");
        webView.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                pageReady = true;
                deliverSharedText();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, android.webkit.WebResourceRequest request) {
                return !request.getUrl().toString().equals("file:///android_asset/index.html");
            }
        });
        webView.setWebChromeClient(new WebChromeClient());
        webView.addJavascriptInterface(new PhotoBridge(), "PhotoScanner");
        webView.addJavascriptInterface(new CalendarBridge(this, webView), "PhoneCalendar");
        webView.loadUrl("file:///android_asset/index.html");
        acceptSharedText(getIntent());
    }

    public class PhotoBridge {
        @JavascriptInterface public boolean aiReady() { return GatewayPrefs.ready(getApplicationContext()); }
        /** 端侧 OCR 永远可用：模型随 APK 分发，不需要联网也不需要 Key。 */
        @JavascriptInterface public boolean offlineReady() { return true; }
        @JavascriptInterface public void choosePhotoOffline() {
            runOnUiThread(() -> {
                if (scanning) return;
                scanning = true;
                try {
                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    intent.setType("image/*");
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    startActivityForResult(intent, 43);
                } catch (Exception e) { finishScan("", "无法打开相册，请检查手机文件选择器。"); }
            });
        }
        @JavascriptInterface public void setLanguage(String language) {
            getPreferences(MODE_PRIVATE).edit().putBoolean("english", "en".equals(language)).apply();
        }
        /** Current AI configuration, so the settings screen can show what is actually in use. */
        @JavascriptInterface public String aiStatus() {
            try {
                String key = GatewayPrefs.apiKey(getApplicationContext());
                return new JSONObject()
                    .put("ready", GatewayPrefs.ready(getApplicationContext()))
                    .put("mode", GatewayPrefs.mode(getApplicationContext()))
                    .put("hasKey", GatewayPrefs.directReady(getApplicationContext()))
                    .put("keyHint", key.length() >= 8 ? "••••" + key.substring(key.length() - 4) : "")
                    .put("gatewayUrl", GatewayPrefs.gatewayUrl(getApplicationContext()))
                    .put("gatewayHasToken", GatewayPrefs.gatewayToken(getApplicationContext()).length() >= 8)
                    .toString();
            } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface public void setAiKey(String key) {
            GatewayPrefs.setApiKey(getApplicationContext(), key);
        }
        @JavascriptInterface public void setGateway(String url, String token) {
            GatewayPrefs.setGatewayUrl(getApplicationContext(), url);
            GatewayPrefs.setGatewayToken(getApplicationContext(), token);
        }
        /** Runs a tiny text request so a bad key or blocked network surfaces before a photo is wasted. */
        @JavascriptInterface public void testAi() {
            new Thread(() -> {
                String message; boolean ok;
                try { message = AiGateway.test(getApplicationContext()); ok = true; }
                catch (AiGateway.GatewayError e) { message = e.getMessage(); ok = false; }
                catch (Exception e) { message = "测试失败，请稍后重试。"; ok = false; }
                final String finalMessage = message; final boolean finalOk = ok;
                runOnUiThread(() -> {
                    if (!isFinishing() && !isDestroyed()) {
                        webView.evaluateJavascript("window.onAiTest && window.onAiTest(" + finalOk + "," + JSONObject.quote(finalMessage) + ")", null);
                    }
                });
            }, "schedule-ai-test").start();
        }
        @JavascriptInterface public void pasteText() {
            runOnUiThread(() -> {
                try {
                    android.content.ClipboardManager clipboard = (android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE);
                    android.content.ClipData clip = clipboard.getPrimaryClip();
                    if (clip == null || clip.getItemCount() == 0 || clip.getItemAt(0).getText() == null) {
                        finishScan("", "剪贴板没有文字，请先在手机相册中提取并复制文字。");return;
                    }
                    String text = clip.getItemAt(0).getText().toString();
                    finishScan(text.substring(0, Math.min(text.length(),30000)), "");
                } catch (Exception e) { finishScan("", "无法读取剪贴板，可长按文字框手动粘贴。"); }
            });
        }
        @JavascriptInterface public void choosePhoto() {
            runOnUiThread(() -> {
                if (scanning) return;
                scanning = true;
                try {
                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    intent.setType("image/*");
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    startActivityForResult(intent, 42);
                } catch (Exception e) { finishScan("", "无法打开相册，请检查手机文件选择器。"); }
            });
        }
    }

    private void finishScan(String text, String error) {
        scanning = false;
        if (!isFinishing() && !isDestroyed()) {
            webView.evaluateJavascript("window.onPhotoText && window.onPhotoText(" +
                JSONObject.quote(text) + "," + JSONObject.quote(error) + ")", null);
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == 43) {
            if (result != RESULT_OK || data == null || data.getData() == null) { finishScan("", "已取消选择照片"); return; }
            webView.evaluateJavascript("window.onOfflineStarted && window.onOfflineStarted()", null);
            android.net.Uri offlineUri = data.getData();
            new Thread(() -> {
                try {
                    JSONObject payload = OcrEngine.recognize(getApplicationContext(), offlineUri);
                    runOnUiThread(() -> {
                        if (isFinishing() || isDestroyed()) return;
                        scanning = false;
                        webView.evaluateJavascript("window.onOfflineOcr && window.onOfflineOcr(" + payload.toString() + ")", null);
                    });
                } catch (OcrEngine.OcrError e) {
                    String reason = e.getMessage();
                    runOnUiThread(() -> finishScan("", reason == null || reason.isEmpty() ? "离线识别失败，请换一张截图重试。" : reason));
                } catch (Exception | OutOfMemoryError e) {
                    runOnUiThread(() -> finishScan("", "离线识别失败，请换一张截图重试。"));
                }
            }, "schedule-ocr").start();
            return;
        }
        if (request != 42) return;
        if (result != RESULT_OK || data == null || data.getData() == null) {
            finishScan("", "已取消选择照片"); return;
        }
        webView.evaluateJavascript("window.onRecognitionStarted && window.onRecognitionStarted()",null);
        android.net.Uri uri=data.getData();
        new Thread(() -> {
            try {
                JSONObject recognitionResult=AiGateway.recognize(getApplicationContext(),uri);
                runOnUiThread(()->{
                    if(isFinishing()||isDestroyed())return;
                    scanning=false;
                    webView.evaluateJavascript("window.onAiRecognition && window.onAiRecognition("+recognitionResult.toString()+")",null);
                });
            } catch(AiGateway.GatewayError e) {
                // The gateway reports an actionable reason; do not flatten it into one generic line.
                String reason = e.getMessage();
                runOnUiThread(() -> finishScan("", reason == null || reason.isEmpty() ? "AI识别失败，请稍后重试。" : reason));
            } catch(Exception | OutOfMemoryError e) {
                runOnUiThread(() -> finishScan("", "AI识别失败，请稍后重试。"));
            }
        },"schedule-photo").start();
    }

    @Override protected void onResume() {
        super.onResume();
        if (webView != null) webView.evaluateJavascript("window.resumeSchedule && window.resumeSchedule()", null);
    }

    private void acceptSharedText(Intent intent) {
        if (intent != null && Intent.ACTION_SEND.equals(intent.getAction()) && "text/plain".equals(intent.getType())) {
            CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if (text != null) {
                pendingText = text.subSequence(0,Math.min(text.length(),30000)).toString();
                deliverSharedText();
            }
        }
    }

    private void deliverSharedText() {
        if (pageReady && pendingText != null) {
            webView.evaluateJavascript("openCourse(); window.onPhotoText("+JSONObject.quote(pendingText)+",'')",null);
            pendingText=null;
        }
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);setIntent(intent);acceptSharedText(intent);
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request == 73) webView.evaluateJavascript("window.refreshPhoneCalendar && window.refreshPhoneCalendar()", null);
    }

    @Override public void onBackPressed() {
        if (webView.canGoBack()) webView.goBack(); else super.onBackPressed();
    }
}

