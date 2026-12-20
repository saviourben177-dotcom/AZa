"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Script from "next/script";
import { Capacitor } from "@capacitor/core";
import { GoogleOneTapAuth } from "capacitor-native-google-one-tap-signin";
import { createClient } from "@/lib/supabase/client";

// Web: Google Identity Services (GIS), rendered/One Tap, as before —
// no PKCE redirect, no signInWithOAuth. Runs entirely in-page; the
// credential comes back via a JS callback on the same page.
//
// Native: capacitor-native-google-one-tap-signin, calling Android's
// real Credential Manager SDK directly — no browser tab, no deep
// link, no hosted handoff page, nothing that depends on any public
// URL being reachable at runtime. This requires TWO things set up in
// Google Cloud Console, per the plugin's own docs:
//   1. A "Web application" OAuth client (NEXT_PUBLIC_GOOGLE_CLIENT_ID)
//      — used by both platforms, passed to initialize().
//   2. An "Android" OAuth client, linked to this app's package name
//      (com.azatechnologies.aza) + the SHA-1 fingerprint of whichever
//      keystore signs the build (debug and release keystores need
//      their own Android client each). This one is NOT referenced in
//      any config file — Google links it purely by package+SHA-1.
// The earlier SIGN_IN_CANCELLED failures trace to #2 never having
// been created (confirmed: android/app/google-services.json shipped
// with an empty "oauth_client": [] array) — not a bug in this plugin
// or this code. If sign-in starts failing again, check that an
// Android-type client exists for the exact keystore signing the APK.
//
// Both paths converge on the same call: supabase.auth.signInWithIdToken
// with the resulting Google ID token, so a signed-in user looks
// identical to Supabase regardless of which path got them there.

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
}: {
  next?: string;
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
  const nativeInitialized = useRef(false);
  const nativeRawNonce = useRef<string | null>(null);
  const fallbackButtonRef = useRef<HTMLDivElement>(null);
  const fallbackRendered = useRef(false);
  const router = useRouter();
  const isNative = Capacitor.isNativePlatform();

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
      router.push(next);
      router.refresh();
      return true;
    },
    [next, router]
  );

  // Native path: capacitor-native-google-one-tap-signin, calling
  // Android's Credential Manager SDK directly. No browser, no deep
  // link, no hosted page — the plugin returns an idToken straight from
  // the on-device account picker, which we hand to the same
  // finishSignIn used by the web path above.
  //
  // initialize() must run once before any sign-in call. It's cheap to
  // call repeatedly (the plugin no-ops if already initialized), so we
  // lazily do it on first tap rather than in a mount effect, keeping
  // this component's native behavior error-visible in the same place
  // as the sign-in call itself.
  const ensureNativeInitialized = useCallback(async () => {
    if (nativeInitialized.current) return true;
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) {
      setStatus("no-client-id");
      return false;
    }
    try {
      // Google's native sign-in (com.google.android.gms.auth.api.identity)
      // needs the SHA-256 hash of the nonce; Supabase's signInWithIdToken
      // needs the original raw (unhashed) nonce, since Supabase hashes it
      // itself and compares against the digest embedded in the ID token.
      // Generate the raw value ourselves (rather than letting the plugin
      // auto-generate one) so we know exactly what to hand to Supabase.
      const { raw, hashed } = await generateNonce();
      nativeRawNonce.current = raw;
      await GoogleOneTapAuth.initialize({ clientId, nonce: hashed });
      nativeInitialized.current = true;
      return true;
    } catch (err) {
      console.error("GoogleOneTapAuth.initialize failed:", err);
      setTapError("Google sign-in isn't set up correctly for this app yet. Please use email instead.");
      setDebugDetail(`native initialize: ${describeError(err)}`);
      return false;
    }
  }, []);

  const handleNativeSignIn = useCallback(async () => {
    setLoading(true);
    setTapError(null);
    const ready = await ensureNativeInitialized();
    if (!ready) {
      setLoading(false);
      return;
    }
    try {
      const result = await GoogleOneTapAuth.signInWithGoogleButtonFlowForNativePlatform();
      if (!result.isSuccess || !result.success) {
        setLoading(false);
        const code = result.noSuccess?.noSuccessReasonCode;
        if (code === "SIGN_IN_CANCELLED") {
          // A genuine user-initiated cancel (backing out of the account
          // picker) carries no additional info from the plugin. A
          // misconfiguration on Google's side (e.g. no Android OAuth
          // client linked to this app's package name + signing
          // certificate's SHA-1 in Google Cloud Console) can also
          // surface as SIGN_IN_CANCELLED, but with extra detail attached
          // — show that case as debug info rather than staying fully
          // silent, so a real setup problem doesn't look identical to
          // the user just backing out.
          if (result.noSuccess?.noSuccessAdditionalInfo) {
            setDebugDetail(`native sign-in: SIGN_IN_CANCELLED — ${result.noSuccess.noSuccessAdditionalInfo}`);
          }
          return;
        }
        setTapError("Couldn't sign you in. Please try again.");
        setDebugDetail(
          `native sign-in: ${code ?? "unknown"}${
            result.noSuccess?.noSuccessAdditionalInfo ? ` — ${result.noSuccess.noSuccessAdditionalInfo}` : ""
          }`
        );
        return;
      }
      // Use the raw nonce we generated and hashed into initialize() above
      // — not GoogleOneTapAuth.getNonce(), which per the plugin's own
      // "auto-created" fallback wording is not guaranteed to be the raw
      // value once a nonce was explicitly supplied to initialize().
      const nonce = nativeRawNonce.current;
      if (!nonce) {
        setLoading(false);
        setTapError("Couldn't sign you in. Please try again.");
        setDebugDetail("native sign-in: missing raw nonce after initialize");
        return;
      }
      const ok = await finishSignIn(result.success.idToken, nonce);
      setLoading(false);
      void ok;
    } catch (err) {
      console.error("Native Google sign-in failed:", err);
      setTapError("Couldn't sign you in. Please try again.");
      setDebugDetail(`native sign-in threw: ${describeError(err)}`);
      setLoading(false);
    }
  }, [ensureNativeInitialized, finishSignIn]);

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
