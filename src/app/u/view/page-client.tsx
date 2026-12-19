"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useRecordParam } from "@/hooks/use-record-param";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { mapDbIdeaToPrototype } from "@/lib/aza/mappers";
import { AppShell } from "@/components/aza/app-shell";
import { BackLink, Empty } from "@/components/aza/kit";
import { IdeaCard } from "@/components/aza/idea-card";
import FollowButton from "./follow-button";
import MessageButton from "./message-button";

type PublicProfile = { id: string | null; full_name: string | null; avatar_url: string | null };

export default function PublicProfilePage() {
  const id = useRecordParam("id");
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [extra, setExtra] = useState<{ job_title: string | null; exact_location: string | null; region: string | null } | null>(null);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [ideas, setIdeas] = useState<ReturnType<typeof mapDbIdeaToPrototype>[]>([]);

  useEffect(() => {
    if (userLoading) return;
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    // Viewing your own profile via /u/ sends you to the full private view instead.
    if (user && user.id === id) {
      router.replace("/profile");
      return;
    }

    const supabase = createClient();
    (async () => {
      try {
        const { data: profileData } = await supabase
          .from("public_profiles")
          .select("id, full_name, avatar_url")
          .eq("id", id)
          .maybeSingle();

        if (!profileData) {
          setNotFound(true);
          return;
        }
        setProfile(profileData);

        const { data: extraData } = await supabase
          .from("profiles")
          .select("job_title, exact_location, region")
          .eq("id", id)
          .maybeSingle();
        setExtra(extraData);

        const [{ count: followerCountData }, { count: followingCountData }, { data: dbIdeas }] = await Promise.all([
          supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", id),
          supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", id),
          supabase
            .from("ideas")
            .select("*")
            .eq("user_id", id)
            .order("created_at", { ascending: false })
            .limit(20),
        ]);
        setFollowerCount(followerCountData ?? 0);
        setFollowingCount(followingCountData ?? 0);

        let isFollowingResult = false;
        if (user) {
          const { data: existingFollow } = await supabase
            .from("follows")
            .select("follower_id")
            .eq("follower_id", user.id)
            .eq("following_id", id)
            .maybeSingle();
          isFollowingResult = !!existingFollow;
        }
        setIsFollowing(isFollowingResult);

        const ideaIds = (dbIdeas ?? []).map((i) => i.id);
        let upvotedIdeaIds = new Set<string>();
        let savedIdeaIds = new Set<string>();
        if (user && ideaIds.length > 0) {
          const [{ data: upvotes }, { data: savedRows }] = await Promise.all([
            supabase.from("idea_upvotes").select("idea_id").eq("user_id", user.id).in("idea_id", ideaIds),
            supabase.from("saved_ideas").select("idea_id").eq("user_id", user.id).in("idea_id", ideaIds),
          ]);
          upvotedIdeaIds = new Set((upvotes ?? []).map((row) => row.idea_id));
          savedIdeaIds = new Set((savedRows ?? []).map((row) => row.idea_id));
        }

        setIdeas(
          (dbIdeas ?? []).map((i) =>
            mapDbIdeaToPrototype({
              ...i,
              author_name: profileData.full_name,
              author_avatar_url: profileData.avatar_url,
              is_upvoted: upvotedIdeaIds.has(i.id),
              is_saved: savedIdeaIds.has(i.id),
            })
          )
        );
      } finally {
        setLoading(false);
      }
    })();
  }, [id, user, userLoading, router]);

  if (userLoading || loading) {
    return (
      <AppShell>
        <div className="py-16 text-center text-sm text-muted-foreground">Loading…</div>
      </AppShell>
    );
  }

  if (notFound || !profile) {
    return (
      <AppShell>
        <BackLink to="/" label="Back" />
        <div className="py-16 text-center text-sm text-muted-foreground">Profile not found.</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <BackLink to="/" label="Back" />

      <div className="mb-6 flex items-start gap-4">
        {profile.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={profile.avatar_url}
            alt={profile.full_name ?? "Profile"}
            className="size-16 shrink-0 rounded-full object-cover"
          />
        ) : (
          <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary-soft font-display text-xl font-extrabold text-primary-strong">
            {(profile.full_name ?? "?").charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-display font-bold text-foreground">
            {profile.full_name ?? "Aza user"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {[extra?.job_title, extra?.exact_location || extra?.region].filter(Boolean).join(" · ")}
          </p>
          <div className="mt-2 flex gap-4 text-sm">
            <span>
              <strong className="tabular">{followerCount}</strong>{" "}
              <span className="text-muted-foreground">followers</span>
            </span>
            <span>
              <strong className="tabular">{followingCount}</strong>{" "}
              <span className="text-muted-foreground">following</span>
            </span>
          </div>
        </div>
      </div>

      {user && (
        <div className="flex gap-2">
          <FollowButton targetId={id ?? ""} initialIsFollowing={isFollowing} />
          <MessageButton targetId={id ?? ""} />
        </div>
      )}

      <h2 className="mb-3 mt-8 text-lg font-display font-bold text-foreground">Ideas</h2>
      {ideas.length === 0 ? (
        <Empty title="No ideas posted yet" />
      ) : (
        <div className="grid gap-3">
          {ideas.map((i) => (
            <IdeaCard key={i.id} idea={i} currentUserId={user?.id} />
          ))}
        </div>
      )}
    </AppShell>
  );
}
