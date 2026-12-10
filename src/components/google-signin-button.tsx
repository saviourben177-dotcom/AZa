"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import Script from "next/script";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp, type URLOpenListenerEvent } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { createClient } from "@/lib/supabase/client";

// Web: Google Identity Services (GIS), rendered/One Tap, as before —
// no PKCE redirect, no signInWithOAuth. Runs entirely in-page; the
// credential comes back via a JS callback on the same page.
//
// Native: capacitor-native-google-one-tap-signin, which wraps
// Android's actual native Google Identity Services / Credential
// Manager SDK — a real native API call, not a WebView-hosted script
// and not a redirect through the system browser. This sidesteps the
// entire category of problem every earlier attempt kept hitting:
// GIS is blocked inside embedded WebViews by Google's own policy, and
// every redirect-based workaround we tried (Capacitor Browser plugin,
// PKCE code exchange, implicit id_token flow via Intent interception)
// ran into a different WebView/browser-boundary issue each time
// (missing native plugin registration, lost PKCE verifier,
// redirect_uri exact-match restrictions). Because this plugin calls
// Android's native SDK directly, none of those boundaries exist here.
//
// Both paths converge on the same call: supabase.auth.signInWithIdToken
// with the resulting Google ID token, so a signed-in user looks
// identical to Supabase regardless of which path got them there.
//
// Requires NEXT_PUBLIC_GOOGLE_CLIENT_ID to be set to a Google Cloud
// "Web application" OAuth Client ID — used for BOTH platforms per this
// plugin's docs (Android also needs this Client ID, not a separate
// Android-type client, since it authenticates via Google Identity
// Services under the hood either way).

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: Record<string, unknown>) => void;
          prompt: (cb?: (notification: unknown) => void) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
          cancel: () => void;
        };
      };
    };
  }
}

interface CredentialResponse {
  credential: string;
}

async function generateNonce() {
  const raw = crypto.randomUUID();
  const encoder = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(raw));
  const hashed = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return { raw, hashed };
}

function describeError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

type Status = "idle" | "one-tap-pending" | "fallback" | "init-error" | "network-error" | "no-client-id";

export default function GoogleSignInButton({
  next = "/",
  handoffPath = "/login",
}: {
  next?: string;
  // Which page to open in the system browser for the native handoff
  // flow (see handleNativeSignIn below). Pass "/signup" when this
  // button is rendered on the signup screen so someone tapping
  // "Continue with Google" from native signup doesn't land on a
  // "Welcome back" login screen in the browser.
  handoffPath?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  // Tracks whether Google's own renderButton() iframe actually mounted
  // in the "fallback" container. We must NOT hide our own clickable
  // button just because status flipped to "fallback" — if
  // renderButton() hasn't succeeded yet (or throws), hiding our button
  // leaves nothing tappable on screen at all. See fallbackRendered
  // effect below, which flips this to true only on confirmed success.
  const [fallbackMounted, setFallbackMounted] = useState(false);
  const [tapError, setTapError] = useState<string | null>(null);
  const [debugDetail, setDebugDetail] = useState<string | null>(null);
  const initialized = useRef(false);
  const fallbackButtonRef = useRef<HTMLDivElement>(null);
  const fallbackRendered = useRef(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const isNative = Capacitor.isNativePlatform();
  // Present when this page was opened by Browser.open() from
  // handleNativeSignIn below (running inside the system browser, not
  // in the app itself — isNative is false here, deliberately, since
  // this tab really is a normal web context). Redirects to the deep
  // link handoff instead of an in-page router.push once sign-in here
  // succeeds.
  const isHandoff = searchParams.get("handoff") === "1";

  const finishSignIn = useCallback(
    async (idToken: string, nonce: string) => {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithIdToken({
        provider: "google",
        token: idToken,
        nonce,
      });
      if (error) {
        console.error("Google sign-in failed:", error);
        setTapError("Couldn't sign you in. Please try again.");
        setDebugDetail(`supabase: ${error.message}`);
        return false;
      }
      if (isHandoff) {
        router.push(`/auth/native-handoff?next=${encodeURIComponent(next)}`);
        return true;
      }
      router.push(next);
      router.refresh();
      return true;
    },
    [next, router, isHandoff]
  );

  // Native path: capacitor-native-google-one-tap-signin (Android's real
  // Credential Manager SDK) turned out to fail with SIGN_IN_CANCELLED
  // on real devices for reasons we couldn't pin down even after
  // confirming SHA-1/OAuth-client config was correct — see the Sept
  // 2026 debugging thread. Replaced with a browser handoff instead:
  // open the same login page in the system browser (Chrome Custom
  // Tabs via @capacitor/browser, not an embedded WebView, so Google's
  // GIS anti-embedded-webview policy doesn't apply), let the already-
  // working web Google sign-in run there, then the browser redirects
  // to /auth/native-handoff which packages the resulting session into
  // a com.azatechnologies.aza://auth-callback deep link.
  // AndroidManifest.xml's intent-filter routes that back into this
  // running app, and the appUrlOpen listener below (registered once,
  // on mount) picks it up and calls setSession() directly.
  const handleNativeSignIn = useCallback(async () => {
    setLoading(true);
    setTapError(null);
    try {
      // a-za.vercel.app (the shared *.vercel.app zone) has been unreachable
      // on some networks; fall back to our own working custom domain.
      const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.azatechnologie.site";
      const url = `${origin}${handoffPath}?next=${encodeURIComponent(next)}&handoff=1`;
      await Browser.open({ url });
      // loading stays true until the deep-link listener resolves it, or
      // the user backs out of the browser without completing sign-in —
      // Browser.open() itself resolves as soon as the tab opens, not
      // when it closes, so we can't tell "cancelled" from "in progress"
      // from here. Give up on it after a while so the button isn't
      // stuck showing "Connecting…" forever if they just close the tab.
      setTimeout(() => {
        setLoading((current) => (current ? false : current));
      }, 90_000);
    } catch (err) {
      console.error("Opening browser for native Google sign-in failed:", err);
      setTapError("Couldn't sign you in. Please try again.");
      setDebugDetail(`native browser-open: ${describeError(err)}`);
      setLoading(false);
    }
  }, [next, handoffPath]);

  // Catches the com.azatechnologies.aza://auth-callback deep link that
  // /auth/native-handoff redirects to once the browser tab finishes
  // Google sign-in. Registered once on mount, native platforms only.
  useEffect(() => {
    if (!isNative) return;

    const listenerPromise = CapacitorApp.addListener(
      "appUrlOpen",
      async (event: URLOpenListenerEvent) => {
        let parsed: URL;
        try {
          parsed = new URL(event.url);
        } catch {
          return;
        }
        if (parsed.protocol !== "com.azatechnologies.aza:" || parsed.hostname !== "auth-callback") {
          return;
        }

        const access_token = parsed.searchParams.get("access_token");
        const refresh_token = parsed.searchParams.get("refresh_token");
        const returnedNext = parsed.searchParams.get("next") ?? next;

        void Browser.close().catch(() => {});

        if (!access_token || !refresh_token) {
          setLoading(false);
          setTapError("Couldn't sign you in. Please try again.");
          setDebugDetail("native handoff: missing tokens in callback URL");
          return;
        }

        const supabase = createClient();
        const { error } = await supabase.auth.setSession({ access_token, refresh_token });
        setLoading(false);
        if (error) {
          console.error("setSession from native handoff failed:", error);
          setTapError("Couldn't sign you in. Please try again.");
          setDebugDetail(`native handoff setSession: ${error.message}`);
          return;
        }
        router.push(returnedNext);
        router.refresh();
      }
    );

    return () => {
      void listenerPromise.then((listener) => listener.remove());
    };
  }, [isNative, next, router]);

  const handleCredential = useCallback(
    async (nonce: string, response: CredentialResponse) => {
      setLoading(true);
      setTapError(null);
      const ok = await finishSignIn(response.credential, nonce);
      setLoading(false);
      void ok;
    },
    [finishSignIn]
  );

  const initGoogle = useCallback(async (): Promise<boolean> => {
    if (initialized.current) return true;
    if (!window.google) return false;

    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) {
      setStatus("no-client-id");
      return false;
    }

    try {
      const { raw, hashed } = await generateNonce();
      if (!window.google) return false;

      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response: CredentialResponse) => handleCredential(raw, response),
        nonce: hashed,
        auto_select: false,
        use_fedcm_for_prompt: false,
        itp_support: true,
      });
      initialized.current = true;
      return true;
    } catch (err) {
      console.error("Google Identity Services failed to initialize:", err);
      setStatus("init-error");
      setDebugDetail(`initialize: ${describeError(err)}`);
      return false;
    }
  }, [handleCredential]);

  const handleScriptLoad = useCallback(async () => {
    if (!window.google) {
      setStatus("init-error");
      setDebugDetail("window.google missing after script load");
      return;
    }
    const ok = await initGoogle();
    if (!ok) {
      setStatus((s) => (s === "no-client-id" ? s : "fallback"));
      return;
    }
    setStatus("one-tap-pending");
    try {
      window.google.accounts.id.prompt((notification) => {
        const n = notification as {
          isNotDisplayed?: () => boolean;
          isSkippedMoment?: () => boolean;
          getNotDisplayedReason?: () => string;
          getSkippedReason?: () => string;
        };
        if (n.isNotDisplayed?.()) {
          setDebugDetail(`not displayed: ${n.getNotDisplayedReason?.() ?? "unknown"}`);
          setStatus("fallback");
        } else if (n.isSkippedMoment?.()) {
          setDebugDetail(`skipped: ${n.getSkippedReason?.() ?? "unknown"}`);
          setStatus("fallback");
        }
      });
    } catch (err) {
      console.error("Google One Tap prompt failed:", err);
      setDebugDetail(`prompt: ${describeError(err)}`);
      setStatus("fallback");
    }
  }, [initGoogle]);

  useEffect(() => {
    if (isNative) return;
    if (status !== "one-tap-pending") return;
    const timer = setTimeout(() => {
      setStatus((current) => (current === "one-tap-pending" ? "fallback" : current));
    }, 2500);
    return () => clearTimeout(timer);
  }, [status, isNative]);

  // One Tap can be silently skipped by the browser (common on mobile
  // Chrome — see isSkippedMoment/isNotDisplayed above) with no error and
  // no visible UI change. Re-calling accounts.id.prompt() on click just
  // retries the same floating prompt the browser already suppressed, so
  // it can look like tapping the button does nothing at all. Once we're
  // in "fallback", render Google's own official button (renderButton)
  // into a hidden container instead — it's a real click on Google's
  // iframe, not a script-triggered prompt, so it isn't subject to the
  // same silent-skip behavior. We swap our own button out for it.
  useEffect(() => {
    if (isNative) return;
    if (status !== "fallback") return;
    if (fallbackRendered.current) return;
    if (!window.google || !fallbackButtonRef.current) return;

    try {
      window.google.accounts.id.renderButton(fallbackButtonRef.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "pill",
        width: 320,
      });
      fallbackRendered.current = true;
      // Only now is it safe to hide our own button — Google's real
      // button has confirmed it mounted, so there's still exactly one
      // clickable control, never zero.
      setFallbackMounted(true);
    } catch (err) {
      console.error("Google renderButton fallback failed:", err);
      setDebugDetail((d) => d ?? `renderButton fallback: ${describeError(err)}`);
      // renderButton failed — keep our own button visible and usable
      // (handleButtonClick still works via accounts.id.prompt()) rather
      // than leaving the screen with nothing tappable.
    }
  }, [status, isNative]);

  useEffect(() => {
    if (isNative) return; // native app never loads/polls for the GIS script
    if (initialized.current) return;
    if (window.google) {
      handleScriptLoad();
      return;
    }

    let attempts = 0;
    const poll = setInterval(() => {
      attempts += 1;
      if (window.google && !initialized.current) {
        clearInterval(poll);
        handleScriptLoad();
        return;
      }
      if (attempts >= 20) {
        clearInterval(poll);
        if (!initialized.current) {
          setStatus((s) => (s === "no-client-id" ? s : "network-error"));
          setDebugDetail("window.google still absent after polling — script genuinely did not load");
        }
      }
    }, 300);

    return () => clearInterval(poll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNative]);

  async function handleButtonClick() {
    setTapError(null);

    if (isNative) {
      await handleNativeSignIn();
      return;
    }

    if (status === "network-error" || status === "init-error") {
      if (window.google && !initialized.current) {
        setDebugDetail(null);
        setStatus("idle");
        await handleScriptLoad();
        return;
      }
      setTapError(
        status === "network-error"
          ? "Couldn't reach Google. Check your connection and try again."
          : "Google sign-in isn't set up correctly for this site yet. Please use email instead, or try again shortly."
      );
      return;
    }

    setLoading(true);
    if (!window.google) {
      setLoading(false);
      setTapError("Couldn't reach Google. Check your connection and try again.");
      setDebugDetail("window.google missing on click");
      return;
    }
    const ready = initialized.current || (await initGoogle());
    setLoading(false);
    if (!ready) return;

    try {
      window.google.accounts.id.prompt();
    } catch (err) {
      console.error("Google One Tap prompt failed on click:", err);
      setDebugDetail(`prompt on click: ${describeError(err)}`);
      setStatus("fallback");
    }
  }

  if (status === "no-client-id") return null;

  return (
    <>
      {!isNative && (
        <Script
          src="https://accounts.google.com/gsi/client"
          strategy="afterInteractive"
          onLoad={handleScriptLoad}
          onError={() => {
            setDebugDetail((d) => d ?? "Script onError fired — confirming via poll before showing an error");
          }}
        />
      )}
      {/* Real Google-rendered button — takes over once One Tap has been
          skipped/not-displayed. Google draws its own button inside this
          div once renderButton() succeeds; our custom button below is
          hidden at that point so there's exactly one clickable control. */}
      {!isNative && (
        <div
          ref={fallbackButtonRef}
          className={status === "fallback" ? "flex w-full justify-center" : "hidden"}
        />
      )}
      <button
        type="button"
        onClick={handleButtonClick}
        disabled={loading}
        className={`flex w-full items-center justify-center gap-2.5 rounded-pill border border-line-strong bg-surface py-3.5 text-[14.5px] font-bold text-ink shadow-card transition active:scale-[0.98] disabled:opacity-60 ${
          !isNative && fallbackMounted ? "hidden" : ""
        }`}
      >
        <Image
          src="/icons/google-icon.png"
          alt=""
          width={18}
          height={18}
          className="h-[18px] w-[18px]"
        />
        {loading ? "Connecting…" : "Continue with Google"}
      </button>
      {loading && (
        <p className="mt-2 text-center text-[12.5px] font-medium text-ink/50">
          Signing you in…
        </p>
      )}
      {tapError && (
        <p role="alert" className="mt-2 text-center text-[12.5px] font-medium text-danger">
          {tapError}
        </p>
      )}
      {/* TEMPORARY debug line — remove once confirmed working. */}
      {debugDetail && (
        <p className="mt-2 break-words text-center text-[10.5px] text-ink/35">
          debug: {debugDetail}
        </p>
      )}
    </>
  );
}
