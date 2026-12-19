"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRecordParam } from "@/hooks/use-record-param";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import MessageThread from "@/components/team-finder/message-thread";
import { sendDirectMessage } from "@/lib/actions/messages";
import { recordHref } from "@/lib/aza/record-routes";

type Conversation = { id: string; user_a_id: string; user_b_id: string };
type OtherProfile = { full_name: string | null; avatar_url: string | null };
type MessageRow = { id: string; sender_id: string; body: string; created_at: string };

export default function DirectMessagePage() {
  const conversationId = useRecordParam("id");
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [otherProfile, setOtherProfile] = useState<OtherProfile | null>(null);
  const [messages, setMessages] = useState<MessageRow[] | null>(null);
  const [notFoundState, setNotFoundState] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    if (!conversationId) {
      setNotFoundState(true);
      setLoading(false);
      return;
    }
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(recordHref("conversation", conversationId))}`);
      return;
    }

    const supabase = createClient();
    (async () => {
      try {
        const { data: conversationData } = await supabase
          .from("conversations")
          .select("id, user_a_id, user_b_id")
          .eq("id", conversationId)
          .single();

        if (
          !conversationData ||
          (conversationData.user_a_id !== user.id && conversationData.user_b_id !== user.id)
        ) {
          setNotFoundState(true);
          return;
        }

        setConversation(conversationData);

        const otherUserId =
          conversationData.user_a_id === user.id
            ? conversationData.user_b_id
            : conversationData.user_a_id;

        const { data: otherProfileData } = await supabase
          .from("public_profiles")
          .select("full_name, avatar_url")
          .eq("id", otherUserId)
          .maybeSingle();

        const { data: messagesData } = await supabase
          .from("messages")
          .select("id, sender_id, body, created_at")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: true });

        setOtherProfile(otherProfileData ?? null);
        setMessages(messagesData ?? []);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, router, conversationId]);

  if (userLoading || loading) {
    return (
      <div className="flex h-dvh items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading…</p>
      </div>
    );
  }

  if (notFoundState || !conversation) {
    return (
      <div className="flex h-dvh items-center justify-center">
        <p className="text-sm text-muted-foreground">Conversation not found.</p>
      </div>
    );
  }

  const otherUserId =
    conversation.user_a_id === user!.id ? conversation.user_b_id : conversation.user_a_id;

  return (
    <div className="flex h-dvh flex-col">
      <div className="flex items-center gap-3 border-b bg-background px-4 pb-4 pt-[calc(env(safe-area-inset-top)+16px)] md:px-5">
        <Link
          href={recordHref("profile", otherUserId)}
          aria-label="Back to profile"
          className="grid size-9 shrink-0 place-items-center rounded-full border text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <ArrowLeft className="size-4" strokeWidth={2} />
        </Link>
        {otherProfile?.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={otherProfile.avatar_url}
            alt={otherProfile.full_name ?? "Profile"}
            className="size-9 shrink-0 rounded-full object-cover"
          />
        ) : (
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft font-display text-sm font-bold text-primary-strong">
            {(otherProfile?.full_name ?? "?").charAt(0).toUpperCase()}
          </div>
        )}
        <Link href={recordHref("profile", otherUserId)} className="min-w-0 hover:underline">
          <p className="truncate text-sm font-bold text-foreground">
            {otherProfile?.full_name ?? "Aza user"}
          </p>
        </Link>
      </div>

      <MessageThread
        messages={messages ?? []}
        currentUserId={user!.id}
        onSend={sendDirectMessage.bind(null, conversationId as string)}
      />
    </div>
  );
}
