package com.chessmahal.app;

import android.net.Uri;
import android.webkit.WebView;
import android.widget.FrameLayout;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = {28, 30, 34})
public class StartupRegressionTest {
    @Test
    public void gameEntryAndOfflineManifestArePackagedBeforeFirstLaunch() throws Exception {
        try (java.io.InputStream entry = RuntimeEnvironment.getApplication().getAssets().open("www/index.html");
             java.io.InputStream manifest = RuntimeEnvironment.getApplication().getAssets().open("www/offline-manifest.json")) {
            assertTrue(entry.read() >= 0);
            assertTrue(manifest.read() >= 0);
        }
    }

    @Test
    public void launcherLoadsOnlyThePackagedGameAndDisablesFileAccess() {
        try (ActivityController<MainActivity> controller =
                Robolectric.buildActivity(MainActivity.class)) {
            controller.create();
            FrameLayout content = (FrameLayout) controller.get().findViewById(android.R.id.content);
            WebView webView = (WebView) ((FrameLayout) content.getChildAt(0)).getChildAt(0);
            assertEquals(MainActivity.START_URL, webView.getUrl());
            assertTrue(webView.getSettings().getDomStorageEnabled());
            assertEquals(android.webkit.WebSettings.LOAD_NO_CACHE, webView.getSettings().getCacheMode());
            assertFalse(webView.getSettings().getAllowFileAccess());
            assertFalse(webView.getSettings().getAllowContentAccess());
        }
    }

    @Test public void nativeAccountBridgeRejectsOtherOrigins() {
        assertTrue(MainActivity.isLocal(Uri.parse(MainActivity.START_URL)));
        assertFalse(MainActivity.isLocal(Uri.parse("https://example.com/index.html")));
        assertFalse(MainActivity.isLocal(Uri.parse("http://appassets.androidplatform.net/index.html")));
        assertFalse(MainActivity.isLocal(Uri.parse("https://appassets.androidplatform.net.evil.example/index.html")));
        assertFalse(MainActivity.isLocal(Uri.parse("https://appassets.androidplatform.net:444/index.html")));
        assertFalse(MainActivity.isLocal(Uri.parse("file:///android_asset/www/index.html")));
    }

    @Test public void nativeApiTransportOnlyAllowsGameEndpoints() {
        assertTrue(MainActivity.allowedApiPath("/api/journey"));
        assertTrue(MainActivity.allowedApiPath("/api/account/welcome"));
        assertFalse(MainActivity.allowedApiPath("https://example.com/api/journey"));
        assertFalse(MainActivity.allowedApiPath("/api/journey?redirect=https://example.com"));
        assertFalse(MainActivity.allowedApiPath("/api/../admin"));
        assertFalse(MainActivity.allowedApiPath("/api/journey/anything"));
    }
}
