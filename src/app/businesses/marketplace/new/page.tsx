"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import NewListingForm from "@/components/business/new-listing-form";
import { Skeleton } from "@/components/skeleton/skeleton";

export default function NewListingPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login?next=/businesses/marketplace/new");
    }
  }, [user, userLoading, router]);

  if (userLoading || !user) {
    return (
      <div className="px-5 pt-7 space-y-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-11 w-full rounded-md" />
        <Skeleton className="h-11 w-full rounded-md" />
        <Skeleton className="h-24 w-full rounded-md" />
      </div>
    );
  }

  return (
    <div className="px-5 pt-7">
      <div className="flex items-center gap-3">
        <Link href="/businesses/marketplace" aria-label="Back" className="flex h-9 w-9 items-center justify-center rounded-full border border-line-strong bg-surface text-ink/60 shadow-card">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M15 19l-7-7 7-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </Link>
        <h1 className="font-display text-[19px] font-bold text-ink">New Listing</h1>
      </div>
      <div className="mt-6"><NewListingForm /></div>
    </div>
  );
}
