// src/app/admin/idea-library/page.tsx

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { IdeaLibraryForm } from "./idea-library-form";
import { IdeaLibraryImportForm } from "./idea-library-import-form";

type IdeaLibraryEntry = {
  id: string;
  title: string;
  category: string | null;
  confidence: string | null;
};

export default function AdminIdeaLibraryPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [editorialId, setEditorialId] = useState<string>("");
  const [entries, setEntries] = useState<IdeaLibraryEntry[] | null>(null);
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

        const { data: entriesData } = await supabase
          .from("idea_library")
          .select("id, title, category, confidence")
          .order("created_at", { ascending: false })
          .limit(100);
        setEntries(entriesData);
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
        <h2 className="mb-3 text-lg font-medium">Add an idea library entry</h2>
        <IdeaLibraryForm defaultOwnerId={editorialId} />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-medium">Bulk import</h2>
        <IdeaLibraryImportForm defaultOwnerId={editorialId} />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-medium">
          Existing entries ({entries?.length ?? 0} shown, most recent first)
        </h2>
        <div className="rounded-lg border border-neutral-200 bg-white">
          <ul className="divide-y divide-neutral-100">
            {entries?.map((e) => (
              <li key={e.id} className="flex justify-between px-4 py-2 text-sm">
                <span>
                  {e.title} — <span className="text-neutral-400">{e.category}</span>
                </span>
                <span className="text-neutral-400">{e.confidence ?? "—"}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
