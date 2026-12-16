// src/app/admin/businesses/page.tsx
//
// Note: per the final scope decision, day-to-day business seeding is
// expected to happen via Supabase's own Table Editor CSV import (faster,
// zero code). This page exists mainly for: (a) single-record create/edit
// when you want validation + audit logging, and (b) bulk import when you
// want the preview/validation step before committing, which the raw Table
// Editor import doesn't give you. Use whichever is faster for the task at
// hand — both write to the same table under the same RLS.

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { BusinessForm } from "./business-form";
import { BusinessImportForm } from "./business-import-form";

type Business = {
  id: string;
  name: string;
  category: string | null;
  state: string | null;
  curator_verified: boolean | null;
};

export default function AdminBusinessesPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [editorialId, setEditorialId] = useState<string>("");
  const [businesses, setBusinesses] = useState<Business[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (profileError || !profile || profile.role !== "admin") {
          router.replace("/");
          return;
        }

        const { data: editorialProfile, error: editorialError } = await supabase
          .from("profiles")
          .select("id")
          .eq("role", "editorial")
          .single();

        if (editorialError || !editorialProfile) {
          throw new Error(
            "No profile with role='editorial' found. The @Aza identity is expected to exist — check profiles table."
          );
        }
        setEditorialId(editorialProfile.id);

        const { data: businessesData } = await supabase
          .from("businesses")
          .select("id, name, category, state, curator_verified")
          .order("created_at", { ascending: false })
          .limit(100);
        setBusinesses(businessesData);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, router]);

  if (userLoading || loading) {
    return <div className="p-8 text-sm text-neutral-400">Loading…</div>;
  }

  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-3 text-lg font-medium">Add a business</h2>
        <BusinessForm defaultOwnerId={editorialId} />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-medium">Bulk import</h2>
        <BusinessImportForm defaultOwnerId={editorialId} />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-medium">
          Existing businesses ({businesses?.length ?? 0} shown, most recent first)
        </h2>
        <div className="rounded-lg border border-neutral-200 bg-white">
          <ul className="divide-y divide-neutral-100">
            {businesses?.map((b) => (
              <li key={b.id} className="flex justify-between px-4 py-2 text-sm">
                <span>
                  {b.name} — <span className="text-neutral-400">{b.category}</span>
                </span>
                <span className="text-neutral-400">{b.state ?? "—"}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
