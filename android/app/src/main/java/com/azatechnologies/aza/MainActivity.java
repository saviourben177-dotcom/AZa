package com.azatechnologies.aza;


import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ObjectAnimator;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.animation.DecelerateInterpolator;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final String APP_URL = "https://a-za.vercel.app";
    private static final long EXIT_CONFIRM_WINDOW_MS = 2000;

    // Vercel's own request logs show plenty of 200s landing around the same
    // moments the WebView reports a failed load here — the request reaches
    // the server fine, but the connection drops before the page finishes
    // transferring (flaky mobile network, not a real outage, not a server
    // crash). A single failed attempt isn't good evidence anything is
    // actually down, so retry a few times quietly before bothering the user
    // with the error screen at all — same idea as sw.js's fetchWithRetry,
    // applied here because the native WebView's own navigation doesn't go
    // through that service worker.
    private static final int MAX_AUTO_RETRIES = 3;
    private static final long RETRY_BASE_DELAY_MS = 1200;

    // A real network timeout (ERR_TIMED_OUT) can take Android's own socket
    // timeout — often 60s or more — to even fire onReceivedError once. Until
    // then the overlay just sits there with a bare spinner, which on a
    // mostly-black background (see overlay_loading.xml) reads as a frozen or
    // black screen rather than "still working on it". Surface a message
    // after a short wait so it's visibly still trying, not stuck.
    private static final long SLOW_LOAD_HINT_DELAY_MS = 6000;

    private LinearLayout loadingOverlay;
    private LinearLayout errorState;
    private Button retryButton;
    private ProgressBar loadingBar;
    private TextView errorMessage;
    private TextView slowLoadHint;
    private View logoView;
    private long lastBackPressTime = 0;
    private int retryAttempt = 0;
    private final Handler retryHandler = new Handler(Looper.getMainLooper());
    private final Handler slowLoadHandler = new Handler(Looper.getMainLooper());
    private final Runnable slowLoadRunnable = this::showSlowLoadHint;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        View overlay = getLayoutInflater().inflate(R.layout.overlay_loading, null);
        loadingOverlay = overlay.findViewById(R.id.loadingOverlay);
        errorState = overlay.findViewById(R.id.errorState);
        retryButton = overlay.findViewById(R.id.retryButton);
        loadingBar = overlay.findViewById(R.id.loadingBar);
        errorMessage = overlay.findViewById(R.id.errorMessage);
        slowLoadHint = overlay.findViewById(R.id.slowLoadHint);
        logoView = overlay.findViewById(R.id.logoImage);

        addContentView(overlay, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.MATCH_PARENT
        ));

        // The WebView itself defaults to a WHITE background. Any gap where
        // the overlay isn't covering it yet (first attach, animation
        // timing, about:blank during a retry) showed as a white flash.
        // Match it to the overlay's near-black so there is never a white
        // frame, no matter what race occurs.
        bridge.getWebView().setBackgroundColor(android.graphics.Color.parseColor("#050C07"));

        logoView.setAlpha(0f);
        ObjectAnimator fadeIn = ObjectAnimator.ofFloat(logoView, "alpha", 0f, 1f);
        fadeIn.setDuration(600);
        fadeIn.setInterpolator(new DecelerateInterpolator());
        fadeIn.start();

        retryButton.setOnClickListener(v -> loadAppUrl());

        bridge.getWebView().setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                // Skip the hide when this is the about:blank we load
                // ourselves inside showError() — that finishing "successfully"
                // must not fade out and hide the error screen underneath it.
                if ("about:blank".equals(url)) {
                    return;
                }
                // A page actually finished loading — clear any pending quiet
                // retry and reset the counter so a later failure gets the
                // full set of retries again, instead of inheriting an
                // exhausted count from an unrelated earlier hiccup.
                retryHandler.removeCallbacksAndMessages(null);
                slowLoadHandler.removeCallbacks(slowLoadRunnable);
                retryAttempt = 0;
                hideLoadingOverlay();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                // Only react to the main document failing to load. Subresource
                // errors (a missing icon, a blocked analytics script, etc.)
                // would otherwise also trigger our full-screen error state,
                // hiding a page that actually loaded fine.
                if (!request.isForMainFrame()) {
                    return;
                }

                // No validated device connectivity at all: retrying won't
                // help, so fail straight to the error screen.
                if (!isNetworkAvailable()) {
                    retryAttempt = 0;
                    showError(getLoadErrorMessage(error));
                    return;
                }

                // Device has a working connection, but this particular load
                // still failed — likely a dropped/reset connection rather
                // than a real outage (see MAX_AUTO_RETRIES comment above).
                // Retry quietly a few times before showing an error screen.
                if (retryAttempt < MAX_AUTO_RETRIES) {
                    retryAttempt++;
                    long delay = RETRY_BASE_DELAY_MS * retryAttempt;
                    // Blank the page now, not just on final failure. Without
                    // this, Chromium is free to paint its own raw error
                    // interstitial for the gap between this failed attempt
                    // and the next retry's loadUrl() actually landing — the
                    // exact "net::ERR_TIMED_OUT page" the overlay is meant
                    // to prevent the user from ever seeing.
                    bridge.getWebView().loadUrl("about:blank");
                    retryHandler.postDelayed(() -> attemptLoad(), delay);
                    return;
                }

                // Don't call super.onReceivedError here — that lets Chromium
                // paint its own "can't open APP_URL" page underneath
                // our overlay. We want only our own error screen visible.
                retryAttempt = 0;
                showError(getLoadErrorMessage(error));
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String scheme = request.getUrl().getScheme();
                if (scheme == null) {
                    return false;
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

        loadAppUrl();
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }

    @Override
    public void onDestroy() {
        retryHandler.removeCallbacksAndMessages(null);
        slowLoadHandler.removeCallbacks(slowLoadRunnable);
        super.onDestroy();
    }

    // Entry point for a fresh load: app cold start, or the user tapping the
    // visible Retry button. Resets the auto-retry counter so this always
    // gets the full set of quiet retries before showing an error again.
    private void loadAppUrl() {
        retryHandler.removeCallbacksAndMessages(null);
        retryAttempt = 0;
        attemptLoad();
    }

    // Shows a "still trying" hint under the spinner after a short delay,
    // so a genuinely slow connection never looks like a frozen or black
    // screen. Cleared by onPageFinished and onDestroy; re-armed on every
    // fresh attemptLoad() so it fires again for each new load, not just
    // the first one.
    private void showSlowLoadHint() {
        if (slowLoadHint != null && loadingBar.getVisibility() == View.VISIBLE) {
            slowLoadHint.setVisibility(View.VISIBLE);
        }
    }

    // Does the actual (re)load, without touching the retry counter — used
    // both by loadAppUrl() and by the quiet auto-retry in onReceivedError().
    private void attemptLoad() {
        if (!isNetworkAvailable()) {
            retryAttempt = 0;
            showError("No internet connection. Check your connection and tap Retry.");
            return;
        }

        errorState.setVisibility(View.GONE);
        if (slowLoadHint != null) {
            slowLoadHint.setVisibility(View.GONE);
        }
        loadingBar.setVisibility(View.VISIBLE);
        loadingOverlay.setVisibility(View.VISIBLE);
        loadingOverlay.setAlpha(1f);

        slowLoadHandler.removeCallbacks(slowLoadRunnable);
        slowLoadHandler.postDelayed(slowLoadRunnable, SLOW_LOAD_HINT_DELAY_MS);

        bridge.getWebView().loadUrl(APP_URL);
    }

    private void hideLoadingOverlay() {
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

    private boolean isNetworkAvailable() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
        if (cm == null) return false;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            android.net.Network nw = cm.getActiveNetwork();
            if (nw == null) return false;
            NetworkCapabilities caps = cm.getNetworkCapabilities(nw);
            return caps != null
                    && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                    && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        } else {
            android.net.NetworkInfo netInfo = cm.getActiveNetworkInfo();
            return netInfo != null && netInfo.isConnected();
        }
    }

    private String getLoadErrorMessage(WebResourceError error) {
        if (!isNetworkAvailable()) {
            return "No internet connection. Check your connection and tap Retry.";
        }

        switch (error.getErrorCode()) {
            case WebViewClient.ERROR_HOST_LOOKUP:
                return "Aza's server could not be found. Check your DNS connection and tap Retry.";
            case WebViewClient.ERROR_CONNECT:
            case WebViewClient.ERROR_TIMEOUT:
                return "Aza's server could not be reached. Tap Retry.";
            case WebViewClient.ERROR_FAILED_SSL_HANDSHAKE:
                return "A secure connection could not be established. Check your date and time, then tap Retry.";
            default:
                return "Aza could not load right now. Tap Retry.";
        }
    }

    private void showError(String msg) {
        slowLoadHandler.removeCallbacks(slowLoadRunnable);
        loadingOverlay.setVisibility(View.VISIBLE);
        loadingOverlay.setAlpha(1f);
        loadingBar.setVisibility(View.GONE);
        if (slowLoadHint != null) {
            slowLoadHint.setVisibility(View.GONE);
        }
        errorState.setVisibility(View.VISIBLE);
        errorMessage.setText(msg);
        // Blank out whatever Chromium tried to render (including its own
        // default offline/error page) so only our error screen is visible.
        bridge.getWebView().loadUrl("about:blank");
    }
}
