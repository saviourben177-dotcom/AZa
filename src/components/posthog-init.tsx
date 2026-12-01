"use client";

import { useEffect } from "react";
import posthog from "posthog-js";
import { createClient } from "@/lib/supabase/client";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

export default function PostHogInit() {
  useEffect(() => {
    const missingVariable = !token
      ? "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN"
      : !host
        ? "NEXT_PUBLIC_POSTHOG_HOST"
        : null;

    if (missingVariable) {
      if (process.env.NODE_ENV !== "production") {
        throw new Error(
          `${missingVariable} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missingVariable} is configured`
        );
      }

      return;
    }

    posthog.init(token, {
      api_host: host,
      defaults: "2026-08-30",
      capture_exceptions: true,
      debug: process.env.NODE_ENV === "development",
    });

    const supabase = createClient();
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        posthog.reset();
        return;
      }

      if ((event === "INITIAL_SESSION" || event === "SIGNED_IN") && session?.user) {
        const previousUserId = posthog.get_property("$user_id");
        if (previousUserId && previousUserId !== session.user.id) {
          posthog.reset();
        }

        const properties: { email?: string; name?: string } = {};
        if (session.user.email) properties.email = session.user.email;

        const fullName = session.user.user_metadata.full_name;
        if (typeof fullName === "string" && fullName) properties.name = fullName;

        posthog.identify(session.user.id, properties);
      }
    });

    return () => authListener.subscription.unsubscribe();
  }, []);

  return null;
}
