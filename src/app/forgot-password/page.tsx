"use client";

import Link from "next/link";
import { BareShell, Form, TextField } from "@/components/aza/kit";
import { api } from "@/lib/aza/api";

export default function ForgotPasswordPage() {
  return (
    <BareShell narrow>
      <h1 className="mb-2 text-3xl font-display font-bold text-foreground">Reset your password</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Enter your email and we&apos;ll send you a link to set a new password.
      </p>

      <Form
        onSubmit={async (d) => {
          await api.requestPasswordReset(d);
        }}
        submitLabel="Send reset link"
        success="Check your email for a reset link"
      >
        <TextField label="Email" name="email" type="email" required />
      </Form>

      <p className="mt-6 text-sm text-foreground">
        Remembered it?{" "}
        <Link href="/login" className="font-bold text-primary-strong hover:underline">
          Log in
        </Link>
      </p>
    </BareShell>
  );
}
