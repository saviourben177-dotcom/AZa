package com.azatechnologies.aza;


import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ObjectAnimator;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.view.animation.DecelerateInterpolator;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.widget.LinearLayout;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

// The app now ships as a fully static export bundled into the APK/AAB
// (Capacitor's webDir points at the exported `out/` directory), so there is
// no network load of a hosted URL to retry, time out, or show an error
// screen for. This activity now only does three things: a brief cosmetic
// splash fade while the local bundle attaches, external-link interception
// (so genuinely external http(s)/other-scheme links open outside the
// WebView, while the app's own https://localhost/... navigation stays
// inside it), and standard back-button handling.
public class MainActivity extends BridgeActivity {

    private static final long EXIT_CONFIRM_WINDOW_MS = 2000;

    private LinearLayout loadingOverlay;
    private View logoView;
    private long lastBackPressTime = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        View overlay = getLayoutInflater().inflate(R.layout.overlay_loading, null);
        loadingOverlay = overlay.findViewById(R.id.loadingOverlay);
        logoView = overlay.findViewById(R.id.logoImage);

        addContentView(overlay, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.MATCH_PARENT
        ));

        // The WebView itself defaults to a WHITE background. Any gap before
        // the local bundle paints its first frame showed as a white flash.
        // Match it to the overlay's near-black so there is never a white
        // frame.
        bridge.getWebView().setBackgroundColor(android.graphics.Color.parseColor("#050C07"));

        logoView.setAlpha(0f);
        ObjectAnimator fadeIn = ObjectAnimator.ofFloat(logoView, "alpha", 0f, 1f);
        fadeIn.setDuration(600);
        fadeIn.setInterpolator(new DecelerateInterpolator());
        fadeIn.start();

        // IMPORTANT: this must extend Capacitor's own BridgeWebViewClient, not a
        // plain WebViewClient. BridgeWebViewClient is what intercepts
        // https://localhost/... and serves the bundled static-export assets out
        // of the APK via bridge.getLocalServer().shouldInterceptRequest(...). A
        // plain WebViewClient has no such interception, so the WebView instead
        // attempts a real network connection to localhost and fails with
        // net::ERR_CONNECTION_REFUSED (this was the cause of the app showing a
        // blank/broken screen on every launch).
        bridge.getWebView().setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                hideLoadingOverlay();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String scheme = request.getUrl().getScheme();
                if (scheme == null) {
                    return super.shouldOverrideUrlLoading(view, request);
                }
                boolean isWebScheme = scheme.equals("http") || scheme.equals("https");
                if (isWebScheme) {
                    String host = request.getUrl().getHost();
                    if ("accounts.google.com".equals(host)) {
                        // Google blocks its sign-in flow inside embedded WebViews
                        // (disallowed_useragent policy). Kept here for any future
                        // web-facing Google navigation that isn't handled by the
                        // native Google Identity Services plugin (see
                        // capacitor-native-google-one-tap-signin, used for the
                        // in-app Continue with Google button, which never
                        // triggers this code path since it never navigates the
                        // WebView anywhere). Hands any such navigation to the
                        // system browser instead of loading it in-WebView.
                        try {
                            Intent intent = new Intent(Intent.ACTION_VIEW, request.getUrl());
                            startActivity(intent);
                        } catch (ActivityNotFoundException e) {
                            Toast.makeText(MainActivity.this, "No app found to handle this link.", Toast.LENGTH_SHORT).show();
                        }
                        return true;
                    }
                    // The app itself is a fully bundled static export served from
                    // https://localhost/ — every in-app navigation (tapping
                    // Discover, Growth, etc.) is same-origin https://localhost/...
                    // and must stay inside the WebView. Only genuinely external
                    // http(s) hosts (e.g. the native-sign-in-failure browser
                    // fallback pointed at NEXT_PUBLIC_SITE_URL) get handed to the
                    // system browser.
                    if ("localhost".equals(host)) {
                        return false;
                    }
                    try {
                        Intent intent = new Intent(Intent.ACTION_VIEW, request.getUrl());
                        startActivity(intent);
                    } catch (ActivityNotFoundException e) {
                        Toast.makeText(MainActivity.this, "No app found to handle this link.", Toast.LENGTH_SHORT).show();
                    }
                    return true;
                }
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, request.getUrl());
                    startActivity(intent);
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "No app found to handle this link.", Toast.LENGTH_SHORT).show();
                }
                return true;
            }
        });

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = bridge.getWebView();
                if (webView != null && webView.canGoBack()) {
                    webView.goBack();
                    return;
                }

                long now = System.currentTimeMillis();
                if (now - lastBackPressTime < EXIT_CONFIRM_WINDOW_MS) {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                } else {
                    lastBackPressTime = now;
                    Toast.makeText(MainActivity.this, "Press back again to exit", Toast.LENGTH_SHORT).show();
                }
            }
        });
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }

    private void hideLoadingOverlay() {
        if (loadingOverlay == null || loadingOverlay.getVisibility() == View.GONE) {
            return;
        }
        ObjectAnimator fadeOut = ObjectAnimator.ofFloat(loadingOverlay, "alpha", 1f, 0f);
        fadeOut.setDuration(400);
        fadeOut.setInterpolator(new DecelerateInterpolator());
        fadeOut.addListener(new AnimatorListenerAdapter() {
            @Override
            public void onAnimationEnd(Animator animation) {
                loadingOverlay.setVisibility(View.GONE);
            }
        });
        fadeOut.start();
    }
}
