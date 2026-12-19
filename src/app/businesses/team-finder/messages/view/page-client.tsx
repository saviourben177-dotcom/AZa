"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useRecordParam } from "@/hooks/use-record-param";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { recordHref } from "@/lib/aza/record-routes";
import MessageThread from "@/components/team-finder/message-thread";

interface Message {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export default function MessageThreadPage() {
  const requestId = useRecordParam("id");
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();

  const [idea, setIdea] = useState<{ title: string; user_id: string } | null>(null);
  const [otherProfile, setOtherProfile] = useState<{ full_name: string | null; avatar_url: string | null } | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [notFoundState, setNotFoundState] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    if (!requestId) {
      setNotFoundState(true);
      setLoading(false);
      return;
    }
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(recordHref("teamMessage", requestId))}`);
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        const { data: request, error } = await supabase
          .from("join_requests")
          .select("id, idea_id, requester_id, status, ideas(title, user_id)")
          .eq("id", requestId)
          .single();

        if (error || !request) {
          setNotFoundState(true);
          return;
        }

        const idea = request.ideas as unknown as { title: string; user_id: string } | null;
        const isRequester = user.id === request.requester_id;
        const isOwner = user.id === idea?.user_id;

        if (!isRequester && !isOwner) {
          setNotFoundState(true);
          return;
        }
        if (request.status !== "accepted") {
          setNotFoundState(true);
          return;
        }

        const otherUserId = isOwner ? request.requester_id : idea?.user_id;
        const { data: otherProfile } = otherUserId
          ? await supabase.from("profiles").select("full_name, avatar_url").eq("id", otherUserId).single()
          : { data: null };

        const { data: messages } = await supabase
          .from("messages")
          .select("id, sender_id, body, created_at")
          .eq("join_request_id", requestId)
          .order("created_at", { ascending: true });

        setIdea(idea);
        setOtherProfile(otherProfile);
        setMessages(messages ?? []);
      } finally {
        setLoading(false);
      }
    })();
  }, [requestId, user, userLoading, router]);

  if (notFoundState) {
    return <div className="px-5 pt-7 text-sm text-ink/55">Conversation not found.</div>;
  }

  if (userLoading || loading || !user) {
    return <div className="px-5 pt-7 text-sm text-ink/55">Loading…</div>;
  }

  return (
    <div className="flex h-dvh flex-col">
      <div className="flex items-center gap-3 border-b border-line px-5 pb-4 pt-7">
        <Link href="/businesses/team-finder/my-requests" aria-label="Back" className="flex h-9 w-9 items-center justify-center rounded-full border border-line-strong bg-surface text-ink/60 shadow-card">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M15 19l-7-7 7-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </Link>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-aza-light font-display text-[13px] font-bold text-aza">
          {(otherProfile?.full_name ?? "?").charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-bold text-ink">{otherProfile?.full_name ?? "Aza user"}</p>
          <p className="truncate text-[11px] font-medium text-ink/45">{idea?.title}</p>
        </div>
      </div>

      <MessageThread joinRequestId={requestId ?? undefined} messages={messages} currentUserId={user.id} />
    </div>
  );
}
