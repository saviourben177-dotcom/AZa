"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import EditProfileForm from "./edit-profile-form";
import { Skeleton } from "@/components/skeleton/skeleton";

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
    return (
      <div className="px-4 py-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-16 w-16 rounded-full" />
          <Skeleton className="h-4 w-32" />
        </div>
        <div className="mt-6 space-y-4">
          <Skeleton className="h-11 w-full rounded-md" />
          <Skeleton className="h-11 w-full rounded-md" />
          <Skeleton className="h-11 w-full rounded-md" />
        </div>
      </div>
    );
  }

  return (
    <EditProfileForm
      currentName={profile?.full_name ?? ""}
      currentAvatarUrl={profile?.avatar_url ?? null}
      email={user.email ?? ""}
    />
  );
}
