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

    private LinearLayout loadingOverlay;
    private LinearLayout errorState;
    private Button retryButton;
    private ProgressBar loadingBar;
    private TextView errorMessage;
    private View logoView;
    private long lastBackPressTime = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        View overlay = getLayoutInflater().inflate(R.layout.overlay_loading, null);
        loadingOverlay = overlay.findViewById(R.id.loadingOverlay);
        errorState = overlay.findViewById(R.id.errorState);
        retryButton = overlay.findViewById(R.id.retryButton);
        loadingBar = overlay.findViewById(R.id.loadingBar);
        errorMessage = overlay.findViewById(R.id.errorMessage);
        logoView = overlay.findViewById(R.id.logoImage);

        addContentView(overlay, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.MATCH_PARENT
        ));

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
                // Don't call super.onReceivedError here — that lets Chromium
                // paint its own "can't open a-za.vercel.app" page underneath
                // our overlay. We want only our own error screen visible.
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

    private void loadAppUrl() {
        if (!isNetworkAvailable()) {
            showError("No internet connection. Tap Retry.");
            return;
        }

        errorState.setVisibility(View.GONE);
        loadingBar.setVisibility(View.VISIBLE);
        loadingOverlay.setVisibility(View.VISIBLE);
        loadingOverlay.setAlpha(1f);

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
        loadingOverlay.setVisibility(View.VISIBLE);
        loadingOverlay.setAlpha(1f);
        loadingBar.setVisibility(View.GONE);
        errorState.setVisibility(View.VISIBLE);
        errorMessage.setText(msg);
        // Blank out whatever Chromium tried to render (including its own
        // default offline/error page) so only our error screen is visible.
        bridge.getWebView().loadUrl("about:blank");
    }
}
