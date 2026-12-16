"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import SettingsForm from "./settings-form";

export default function SettingsPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [isPublic, setIsPublic] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login?next=/profile/settings");
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("is_public")
          .eq("id", user.id)
          .single();
        setIsPublic(profile?.is_public ?? true);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, router]);

  if (userLoading || loading || !user) {
    return <div className="py-16 text-center text-sm text-muted-foreground">Loading…</div>;
  }

  return <SettingsForm initialIsPublic={isPublic} />;
}
