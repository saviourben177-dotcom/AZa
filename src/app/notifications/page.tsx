"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import NotificationRow from "@/components/notification-row";
import MarkAllReadButton from "@/components/mark-all-read-button";
import { AppShell } from "@/components/aza/app-shell";
import { PageHeader } from "@/components/aza/ui";
import { Empty } from "@/components/aza/kit";
import type { AppNotification } from "@/lib/types";

export default function NotificationsPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login?next=/notifications");
      return;
    }

    const supabase = createClient();
    (async () => {
      try {
        const { data: notifications } = await supabase
          .from("notifications")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(50);

        setItems((notifications ?? []) as AppNotification[]);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, router]);

  if (userLoading || loading) {
    return (
      <AppShell>
        <PageHeader title="Notifications" sub="Deadlines, replies and team updates." />
        <div className="flex items-center justify-center py-12">
          <p className="text-sm text-muted-foreground">Loading…</p>
        </div>
      </AppShell>
    );
  }

  const hasUnread = items.some((n) => !n.read_at);

  return (
    <AppShell>
      <PageHeader
        title="Notifications"
        sub="Deadlines, replies and team updates."
        action={<MarkAllReadButton hasUnread={hasUnread} />}
      />

      {items.length === 0 ? (
        <Empty
          title="No notifications yet"
          sub="We'll let you know about new matches, deadlines, and activity here."
        />
      ) : (
        <div className="grid gap-2.5">
          {items.map((n) => (
            <NotificationRow key={n.id} notification={n} />
          ))}
        </div>
      )}
    </AppShell>
  );
}
