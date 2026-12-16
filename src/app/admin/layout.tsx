"use client";

// Everything under /admin is gated here. This is a UX/routing convenience —
// the real enforcement is RLS on every table these pages touch. If this
// check were ever removed by mistake, RLS still prevents unauthorized
// writes; it would just produce ugly errors instead of a clean redirect.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { requireAdmin } from "@/lib/actions/admin/require-admin";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (userLoading) return;

    if (!user) {
      router.replace("/login");
      return;
    }

    const supabase = createClient();
    (async () => {
      try {
        const session = await requireAdmin(supabase, user);
        if (!session) {
          router.replace("/");
          return;
        }
        setAuthorized(true);
      } finally {
        setChecking(false);
      }
    })();
  }, [user, userLoading, router]);

  if (userLoading || checking || !authorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-50 text-sm text-neutral-500">
        Loading…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="border-b border-neutral-200 bg-white px-6 py-4">
        <h1 className="text-lg font-semibold">Aza Content Seeder</h1>
        <p className="text-sm text-neutral-500">
          Temporary launch tool — not a permanent Aza feature.
        </p>
      </header>
      <main className="p-6">{children}</main>
    </div>
  );
}
