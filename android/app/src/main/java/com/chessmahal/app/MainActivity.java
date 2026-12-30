package com.chessmahal.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.view.WindowInsets;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;
import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialProviderConfigurationException;
import androidx.credentials.exceptions.NoCredentialException;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;

/** Runs the game from APK assets. Only identity and cloud progress use the network. */
public class MainActivity extends ComponentActivity {
    static final String ORIGIN = "https://appassets.androidplatform.net";
    static final String START_URL = ORIGIN + "/index.html";
    private WebView webView;
    private CancellationSignal signInCancellation;
    private ValueCallback<Uri[]> fileCallback;
    private static final int FILE_REQUEST = 41;
    private static final int SAVE_REQUEST = 42;
    private String exportJson;
    private final ExecutorService apiExecutor = Executors.newFixedThreadPool(2);
    static final String API_ORIGIN = "https://chessmahal.edorukalganturk.chatgpt.site";
    static boolean allowedApiPath(String path) {
        return "/api/journey".equals(path) || "/api/account/welcome".equals(path);
    }

    static boolean isLocal(Uri uri) {
        return "https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getHost())
                && (uri.getPort() == -1 || uri.getPort() == 443);
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(20, 34, 29));
        frame.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            } else {
                view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        setContentView(frame);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (webView == null) { finish(); return; }
                // The game steps back one screen itself (dialog, lesson, tab); it answers false on its home screen.
                webView.evaluateJavascript(
                        "(function(){try{return window.chessMahalBack?window.chessMahalBack()===true:false;}catch(e){return false;}})()",
                        handled -> {
                            if ("true".equals(handled) || isFinishing() || isDestroyed()) return;
                            if (webView != null && webView.canGoBack()) webView.goBack();
                            else finish();
                        });
            }
        });
        try { webView = new WebView(this); }
        catch (RuntimeException unavailable) {
            TextView message = new TextView(this);
            message.setText("ChessMahal needs Android System WebView. Please install or update it and reopen the app.");
            message.setTextColor(Color.WHITE);
            message.setPadding(32, 64, 32, 32);
            frame.addView(message);
            return;
        }
        frame.addView(webView, new FrameLayout.LayoutParams(-1, -1));
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);
        // The phone-wide font size would otherwise scale every label and break the fixed phone layout;
        // the game's own Interface size setting scales text, board and buttons together instead.
        settings.setTextZoom(100);
        webView.setBackgroundColor(Color.rgb(20, 34, 29));
        WebViewAssetLoader.AssetsPathHandler assets = new WebViewAssetLoader.AssetsPathHandler(this);
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/", path -> assets.handle("www/" + (path.isEmpty() ? "index.html" : path)))
                .build();
        webView.setWebViewClient(new WebViewClientCompat() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                WebResourceResponse local = loader.shouldInterceptRequest(request.getUrl());
                if (local != null) return local;
                // Missing package assets must never fall through to a live website.
                if (isLocal(request.getUrl())) return new WebResourceResponse("text/plain", "UTF-8", 404,
                        "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
                return null;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (isLocal(request.getUrl())) return false;
                if (request.isForMainFrame()) openExternal(request.getUrl());
                return true;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("application/json")
                        .addCategory(Intent.CATEGORY_OPENABLE);
                try { startActivityForResult(intent, FILE_REQUEST); }
                catch (ActivityNotFoundException error) { fileCallback.onReceiveValue(null); fileCallback = null; }
                return true;
            }
        });
        webView.setDownloadListener((url, agent, disposition, mime, length) -> openExternal(Uri.parse(url)));
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(webView, "ChessMahalNative", Collections.singleton(ORIGIN),
                    (view, message, sourceOrigin, isMainFrame, reply) -> {
                        if (!isMainFrame || !isLocal(sourceOrigin)) return;
                        onNativeRequest(message, reply);
                    });
        }
        if (state == null || webView.restoreState(state) == null || !isLocal(Uri.parse(webView.getUrl() == null ? "" : webView.getUrl()))) {
            webView.loadUrl(START_URL);
        }
    }

    private void onNativeRequest(WebMessageCompat message, JavaScriptReplyProxy reply) {
        String id = "";
        try {
            String data = message.getData();
            if (data == null || data.length() > 24000) return;
            JSONObject request = new JSONObject(data);
            id = request.getString("id");
            if (!id.matches("[a-zA-Z0-9-]{1,80}")) return;
            String action = request.getString("action");
            if ("google-sign-in".equals(action)) googleSignIn(id, reply);
            else if ("sign-out".equals(action)) clearSignIn(id, reply);
            else if ("game-api".equals(action)) gameApi(id, request, reply);
            else respond(reply, id, null, "native/unsupported");
        } catch (Exception error) { respond(reply, id, null, "native/unavailable"); }
    }

    private Executor uiExecutor() { return command -> runOnUiThread(command); }

    private void gameApi(String id, JSONObject request, JavaScriptReplyProxy reply) {
        String path = request.optString("path", "");
        String token = request.optString("token", "");
        JSONObject body = request.optJSONObject("body");
        if (!allowedApiPath(path) || !token.matches("[A-Za-z0-9._-]{20,12000}")
                || body == null || body.toString().length() > 12000) {
            respond(reply, id, null, "native/unsupported"); return;
        }
        if (!connected()) { respond(reply, id, null, "native/offline"); return; }
        apiExecutor.execute(() -> {
            HttpsURLConnection connection = null;
            try {
                connection = (HttpsURLConnection) new URL(API_ORIGIN + path).openConnection();
                connection.setInstanceFollowRedirects(false);
                connection.setConnectTimeout(12000);
                connection.setReadTimeout(20000);
                connection.setRequestMethod("POST");
                connection.setRequestProperty("Authorization", "Bearer " + token);
                connection.setRequestProperty("Content-Type", "application/json");
                connection.setDoOutput(true);
                byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
                connection.setFixedLengthStreamingMode(bytes.length);
                try (java.io.OutputStream output = connection.getOutputStream()) { output.write(bytes); }
                int status = connection.getResponseCode();
                InputStream input = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
                ByteArrayOutputStream output = new ByteArrayOutputStream();
                if (input != null) try (InputStream stream = input) {
                    byte[] buffer = new byte[8192]; int count;
                    while ((count = stream.read(buffer)) != -1) {
                        if (output.size() + count > 1048576) throw new java.io.IOException("Response too large");
                        output.write(buffer, 0, count);
                    }
                }
                JSONObject response = new JSONObject().put("id", id).put("status", status)
                        .put("body", new String(output.toByteArray(), StandardCharsets.UTF_8));
                runOnUiThread(() -> {
                    if (!isDestroyed()) try { reply.postMessage(response.toString()); }
                    catch (IllegalStateException ignored) { /* The local document was closed. */ }
                });
            } catch (Exception failure) {
                runOnUiThread(() -> { if (!isDestroyed()) respond(reply, id, null, "native/unavailable"); });
            } finally { if (connection != null) connection.disconnect(); }
        });
    }

    private boolean connected() {
        ConnectivityManager manager = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
        NetworkCapabilities network = manager.getNetworkCapabilities(manager.getActiveNetwork());
        return network != null && network.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    private void googleSignIn(String id, JavaScriptReplyProxy reply) {
        if (!connected()) { respond(reply, id, null, "native/offline"); return; }
        if (signInCancellation != null) { respond(reply, id, null, "native/busy"); return; }
        String clientId = getString(R.string.google_web_client_id);
        if (clientId.isEmpty()) { respond(reply, id, null, "native/configuration"); return; }
        GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(clientId).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
        signInCancellation = new CancellationSignal();
        CredentialManager.create(this).getCredentialAsync(this, request, signInCancellation, uiExecutor(),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override public void onResult(GetCredentialResponse result) {
                        signInCancellation = null;
                        Credential credential = result.getCredential();
                        if (!(credential instanceof CustomCredential)) { respond(reply, id, null, "native/unavailable"); return; }
                        try {
                            if (!GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())
                                    && !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_SIWG_CREDENTIAL.equals(credential.getType())) {
                                respond(reply, id, null, "native/unavailable"); return;
                            }
                            String token = GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken();
                            respond(reply, id, token, null);
                        } catch (Exception invalid) { respond(reply, id, null, "native/unavailable"); }
                    }
                    @Override public void onError(GetCredentialException error) {
                        signInCancellation = null;
                        respond(reply, id, null, error instanceof GetCredentialCancellationException ? "native/cancelled"
                                : error instanceof NoCredentialException ? "native/no-account"
                                : error instanceof GetCredentialProviderConfigurationException ? "native/configuration" : "native/unavailable");
                    }
                });
    }

    private void clearSignIn(String id, JavaScriptReplyProxy reply) {
        CredentialManager.create(this).clearCredentialStateAsync(new ClearCredentialStateRequest(), null, uiExecutor(),
                new CredentialManagerCallback<Void, ClearCredentialException>() {
                    @Override public void onResult(Void unused) { respond(reply, id, "", null); }
                    @Override public void onError(ClearCredentialException error) { respond(reply, id, null, "native/unavailable"); }
                });
    }

    private void respond(JavaScriptReplyProxy reply, String id, String token, String error) {
        if (isFinishing() || isDestroyed()) return;
        try {
            JSONObject response = new JSONObject().put("id", id);
            if (error != null) response.put("error", error);
            else response.put("token", token);
            reply.postMessage(response.toString());
        } catch (Exception ignored) { /* The originating document may have closed. */ }
    }

    private void openExternal(Uri uri) {
        String url = uri.toString();
        if (url.startsWith("data:application/json;") || url.startsWith("data:application/json,")) {
            if (exportJson != null || url.length() > 3_000_000) return;
            try {
                exportJson = Uri.decode(url.substring(url.indexOf(',') + 1));
                new JSONObject(exportJson);
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .setType("application/json").addCategory(Intent.CATEGORY_OPENABLE)
                        .putExtra(Intent.EXTRA_TITLE, "chessmahal-progress.json"), SAVE_REQUEST);
            } catch (Exception ignored) { exportJson = null; }
            return;
        }
        if (!"https".equals(uri.getScheme()) && !"mailto".equals(uri.getScheme())) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
        catch (ActivityNotFoundException ignored) { /* Optional links must not interrupt a lesson. */ }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == SAVE_REQUEST && exportJson != null) {
            if (result == RESULT_OK && data != null && data.getData() != null) {
                try (java.io.OutputStream output = getContentResolver().openOutputStream(data.getData())) {
                    if (output != null) output.write(exportJson.getBytes(StandardCharsets.UTF_8));
                } catch (Exception error) {
                    Toast.makeText(this, "Could not save progress backup.", Toast.LENGTH_SHORT).show();
                }
            }
            exportJson = null;
        }
        if (request == FILE_REQUEST && fileCallback != null) {
            fileCallback.onReceiveValue(result == RESULT_OK && data != null ? new Uri[]{data.getData()} : null);
            fileCallback = null;
        }
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        if (webView != null) webView.saveState(state);
        super.onSaveInstanceState(state);
    }
    @Override protected void onDestroy() {
        apiExecutor.shutdownNow();
        if (signInCancellation != null) signInCancellation.cancel();
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        if (webView != null) {
            webView.stopLoading();
            ((FrameLayout) webView.getParent()).removeView(webView);
            webView.destroy();
        }
        super.onDestroy();
    }
}
