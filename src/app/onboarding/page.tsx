"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import OnboardingForm from "./onboarding-form";
import { Skeleton } from "@/components/skeleton/skeleton";

export default function OnboardingPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [fullName, setFullName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login?next=/onboarding");
      return;
    }

    const supabase = createClient();
    (async () => {
      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .single();

        setFullName(profile?.full_name ?? null);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, router]);

  if (userLoading || loading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-10">
        <Skeleton className="h-10 w-40 rounded-md" />
        <Skeleton className="h-3.5 w-56" />
      </div>
    );
  }

  return <OnboardingForm initialFullName={fullName} />;
}
