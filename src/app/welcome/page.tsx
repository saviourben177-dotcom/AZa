"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { hasSeenIntro } from "@/lib/intro/storage";
import WelcomeCard from "./welcome-card";
import { Skeleton } from "@/components/skeleton/skeleton";

export default function WelcomePage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [loading, setLoading] = useState(true);
  const [redirecting, setRedirecting] = useState(false);
  const [opportunityCount, setOpportunityCount] = useState(0);

  useEffect(() => {
    if (userLoading) return;

    // Authenticated users never need the pre-auth pitch — send them home.
    if (user) {
      setRedirecting(true);
      router.replace("/");
      return;
    }

    // Already seen it on this device — don't force it again.
    if (hasSeenIntro()) {
      setRedirecting(true);
      router.replace("/login");
      return;
    }

    const supabase = createClient();
    (async () => {
      try {
        const { count } = await supabase
          .from("opportunities")
          .select("*", { count: "exact", head: true });
        setOpportunityCount(count ?? 0);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, router]);

  if (userLoading || redirecting || loading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-10">
        <Skeleton className="h-10 w-40 rounded-md" />
        <Skeleton className="h-3.5 w-56" />
      </div>
    );
  }

  return <WelcomeCard opportunityCount={opportunityCount} />;
}
