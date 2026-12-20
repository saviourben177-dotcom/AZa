"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/aza/app-shell";
import { BackLink, Empty } from "@/components/aza/kit";
import { SkeletonListRow } from "@/components/skeleton/skeleton-card";
import { PageHeader } from "@/components/aza/ui";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { recordHref } from "@/lib/aza/record-routes";

type FollowedProfile = { id: string | null; full_name: string | null; avatar_url: string | null };

export default function FollowingPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [profiles, setProfiles] = useState<FollowedProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login?next=/profile/following");
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        const { data: follows } = await supabase
          .from("follows")
          .select("following_id")
          .eq("follower_id", user.id);

        const ids = (follows ?? []).map((f) => f.following_id);
        const { data: profilesData } =
          ids.length > 0
            ? await supabase.from("public_profiles").select("id, full_name, avatar_url").in("id", ids)
            : { data: [] };
        setProfiles(profilesData ?? []);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, router]);

  if (userLoading || loading || !user) {
    return (
      <AppShell>
        <div className="space-y-3">
          <SkeletonListRow />
          <SkeletonListRow />
          <SkeletonListRow />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <BackLink to="/profile" label="Profile" />
      <PageHeader title="Following" sub="Only you can see this list." />
      {profiles.length === 0 ? (
        <Empty title="You're not following anyone yet" sub="Follow people from their profile." />
      ) : (
        <ul className="divide-y overflow-hidden rounded-lg border">
          {profiles.filter((p) => p.id).map((p) => (
            <li key={p.id}>
              <Link href={recordHref("profile", p.id as string)} className="flex items-center gap-3 p-4 hover:bg-accent">
                {p.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.avatar_url}
                    alt={p.full_name ?? "Profile"}
                    className="size-10 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <div className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft font-display text-sm font-bold text-primary-strong">
                    {(p.full_name ?? "?").charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="truncate font-medium text-foreground">
                  {p.full_name ?? "Aza user"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
