"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";

export default function CuratorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login?next=/curator");
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();

        if (!profile || (profile.role !== "curator" && profile.role !== "admin")) {
          router.replace("/profile");
          return;
        }

        setAuthorized(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, router]);

  if (userLoading || loading || !authorized) {
    return (
      <div className="flex justify-center px-4 pt-10">
        <p className="text-[13px] text-ink/50">Loading…</p>
      </div>
    );
  }

  return (
    <div className="px-4 pt-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-xl font-extrabold text-ink">
          Curator dashboard
        </h1>
        <Link href="/profile" className="text-[12px] font-semibold text-ink/50">
          Exit
        </Link>
      </div>

      <div className="mb-5 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <CuratorTab href="/curator" label="Opportunities" />
        <CuratorTab href="/curator/courses" label="Courses" />
        <CuratorTab href="/curator/tools" label="Business Tools" />
        <CuratorTab href="/curator/incubators" label="Incubators" />
        <CuratorTab href="/curator/businesses" label="Businesses" />
        <CuratorTab href="/curator/prices" label="Prices" />
        <CuratorTab href="/curator/reports" label="Reports" />
      </div>

      {children}
    </div>
  );
}

function CuratorTab({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="shrink-0 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[12.5px] font-semibold text-ink/70"
    >
      {label}
    </Link>
  );
}
