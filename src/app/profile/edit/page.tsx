"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import EditProfileForm from "./edit-profile-form";

export default function EditProfilePage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [profile, setProfile] = useState<{ full_name: string | null; avatar_url: string | null } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login?next=/profile/edit");
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        const { data } = await supabase
          .from("profiles")
          .select("full_name, avatar_url")
          .eq("id", user.id)
          .single();
        setProfile(data);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, router]);

  if (userLoading || loading || !user) {
    return <div className="py-16 text-center text-sm text-muted-foreground">Loading…</div>;
  }

  return (
    <EditProfileForm
      currentName={profile?.full_name ?? ""}
      currentAvatarUrl={profile?.avatar_url ?? null}
      email={user.email ?? ""}
    />
  );
}
