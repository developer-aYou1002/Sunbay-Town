package com.developerayou1002.sunbaytown;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.MimeTypeMap;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONException;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Collections;
import java.util.Date;
import java.util.Locale;

public final class MainActivity extends Activity {
    // 保持来源、入口及默认 WebView 数据目录稳定，更新时绝不清存储。
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String ENTRY = ORIGIN + "/game/index.html";
    private static final int OPEN = 1, CREATE = 2, LIMIT = 524288;
    private WebView web;
    private WebMessagePort files;
    private int pending;
    private byte[] outgoing;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(0xff45773e);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        root.addView(web);
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                DisplayCutout cut = insets.getDisplayCutout();
                int left = cut == null ? 0 : cut.getSafeInsetLeft();
                int right = cut == null ? 0 : cut.getSafeInsetRight();
                int top = cut == null ? 0 : cut.getSafeInsetTop();
                int bottom = cut == null ? 0 : cut.getSafeInsetBottom();
                if (Build.VERSION.SDK_INT >= 29)
                    bottom = Math.max(bottom, insets.getMandatorySystemGestureInsets().bottom);
                // 部分模拟屏把短边的切口坐标当成长边，返回接近整屏的安全边距。
                // 仅在安全区会把横屏压成竖屏时限制异常值，正常切口逐像素保留。
                int width = view.getResources().getDisplayMetrics().widthPixels;
                int height = view.getResources().getDisplayMetrics().heightPixels;
                if (cut != null && width > height && width - left - right <= height - top - bottom) {
                    // 异常时改用切口自身宽度。API 28 无分侧矩形时保留保守边距。
                    int limit = Math.min((width - height - 1) / 2, width / 12);
                    if (left > limit) left = Build.VERSION.SDK_INT >= 29
                        ? Math.min(limit, cut.getBoundingRectLeft().width()) : limit;
                    if (right > limit) right = Build.VERSION.SDK_INT >= 29
                        ? Math.min(limit, cut.getBoundingRectRight().width()) : limit;
                }
                view.setPadding(left, top, right, bottom);
                return insets.consumeDisplayCutout();
            });
        }
        if (Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        fullscreen();
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !ENTRY.equals(request.getUrl().toString());
            }
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                if (files != null) files.close();
                files = null;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String path = uri.getPath();
                if ("https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getAuthority())
                        && path != null && path.matches("/game/(assets/)?[A-Za-z0-9_-]+[.][a-z0-9]+")) {
                    String ext = path.substring(path.lastIndexOf('.') + 1);
                    String type = "js".equals(ext) ? "text/javascript" :
                        MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                    try {
                        InputStream data = getAssets().open(path.substring(1));
                        return new WebResourceResponse(type, "UTF-8", 200, "OK",
                            Collections.singletonMap("Content-Security-Policy",
                                "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-src 'none'; object-src 'none'; connect-src 'none'; base-uri 'none'"),
                            data);
                    } catch (IOException ignored) { }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (!ENTRY.equals(url) || files != null) return;
                WebMessagePort[] channel = view.createWebMessageChannel();
                files = channel[0];
                files.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                    @Override public void onMessage(WebMessagePort port, WebMessage message) {
                        choose(message.getData());
                    }
                });
                view.postWebMessage(new WebMessage("sunbay-files", new WebMessagePort[]{channel[1]}),
                                    Uri.parse(ORIGIN));
            }
        });
        web.loadUrl(ENTRY);
    }

    private void fullscreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller == null) return;
            controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            controller.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN |
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) fullscreen();
    }
    private void back() {
        web.evaluateJavascript("window.sunbayBack && window.sunbayBack()", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }
    @Override public void onBackPressed() { back(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onDestroy() {
        if (files != null) files.close();
        files = null;
        ((FrameLayout)web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }

    // 只使用玩家本次选择的文档。不把 URI、路径、目录访问权交给网页。
    private void choose(String data) {
        if (pending != 0) return;
        try {
            JSONObject request = new JSONObject(data);
            String action = request.getString("action");
            Intent intent;
            if ("export".equals(action)) {
                outgoing = request.getString("text").getBytes(StandardCharsets.UTF_8);
                String kind = "异常原文".equals(request.optString("kind")) ? "异常原文" : "存档";
                String time = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(new Date());
                intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json")
                    .putExtra(Intent.EXTRA_TITLE, "晴湾小镇-" + kind + "-" + time + ".json");
                pending = CREATE;
            } else if ("import".equals(action)) {
                // 部分文件管理器把下载的 JSON 标成纯文本或未知类型，内容由存档簿校验。
                intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*")
                    .putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                        "application/json", "text/plain", "application/octet-stream"
                    });
                pending = OPEN;
            } else return;
            startActivityForResult(intent.addCategory(Intent.CATEGORY_OPENABLE), pending);
        } catch (JSONException | RuntimeException e) {
            respond("error", "无法打开文件选择器，请检查系统文件应用。");
        }
    }

    private void respond(String key, String value) {
        pending = 0;
        outgoing = null;
        if (files != null) files.postMessage(new WebMessage(
            "{" + JSONObject.quote(key) + ":" + JSONObject.quote(value) + "}"));
    }

    @Override protected void onActivityResult(int request, int result, Intent intent) {
        super.onActivityResult(request, result, intent);
        if (request != pending || pending == 0) return;
        Uri uri = intent == null ? null : intent.getData();
        if (result != RESULT_OK || uri == null || !"content".equals(uri.getScheme())) {
            respond("cancel", "yes");
            return;
        }
        byte[] snapshot = outgoing;
        new Thread(() -> {
            try {
                if (request == CREATE) {
                    try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                        if (out == null) throw new IOException();
                        out.write(snapshot);
                    }
                    runOnUiThread(() -> respond("saved", "yes"));
                } else {
                    ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                    try (InputStream in = getContentResolver().openInputStream(uri)) {
                        if (in == null) throw new IOException();
                        byte[] chunk = new byte[8192];
                        int n;
                        while ((n = in.read(chunk)) != -1) {
                            if (buffer.size() + n > LIMIT) {
                                runOnUiThread(() -> respond("error", "文件超过 512 KB，请选择晴湾小镇存档。"));
                                return;
                            }
                            buffer.write(chunk, 0, n);
                        }
                    }
                    String text = buffer.toString("UTF-8");
                    runOnUiThread(() -> respond("text", text));
                }
            } catch (IOException | RuntimeException e) {
                runOnUiThread(() -> respond("error", "文件读写失败，请检查空间或重新选择。"));
            }
        }, "Sunbay-document").start();
    }
}
