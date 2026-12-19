"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BareShell, Form, TextField } from "@/components/aza/kit";
import { api } from "@/lib/aza/api";
import { createClient } from "@/lib/supabase/client";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [ready, setReady] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const code = searchParams.get("code");

    (async () => {
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) setSessionError(error.message);
        setReady(true);
        return;
      }

      // Fallback for an implicit-flow link, where the tokens arrive in the
      // URL fragment instead of a query param.
      if (typeof window !== "undefined" && window.location.hash) {
        const hashParams = new URLSearchParams(window.location.hash.slice(1));
        const access_token = hashParams.get("access_token");
        const refresh_token = hashParams.get("refresh_token");
        if (access_token && refresh_token) {
          const { error } = await supabase.auth.setSession({ access_token, refresh_token });
          if (error) setSessionError(error.message);
          setReady(true);
          return;
        }
      }

      setSessionError("This reset link is missing or has already been used.");
      setReady(true);
    })();
  }, [searchParams]);

  if (!ready) {
    return (
      <BareShell narrow>
        <p className="text-sm text-muted-foreground">Verifying your reset link…</p>
      </BareShell>
    );
  }

  if (sessionError) {
    return (
      <BareShell narrow>
        <h1 className="mb-4 text-2xl font-display font-bold text-foreground">Link expired</h1>
        <p className="text-sm text-muted-foreground">
          {sessionError} Request a new link from the forgot password page and try again.
        </p>
      </BareShell>
    );
  }

  return (
    <BareShell narrow>
      <h1 className="mb-6 text-3xl font-display font-bold text-foreground">Set a new password</h1>
      <Form
        onSubmit={async (d) => {
          await api.updatePassword(d);
          router.push("/");
          router.refresh();
        }}
        submitLabel="Update password"
        success="Password updated"
      >
        <TextField
          label="New password"
          name="password"
          type="password"
          required
          hint="At least 8 characters"
        />
      </Form>
    </BareShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
