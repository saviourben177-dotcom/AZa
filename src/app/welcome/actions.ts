"use client";

import type { useRouter } from "next/navigation";
import { markIntroSeen as markIntroSeenInStorage } from "@/lib/intro/storage";

type Router = ReturnType<typeof useRouter>;

// Used by both "Skip" and "Get Started" — either way, the user should
// never see this intro again on this device.
export function completeIntro(router: Router) {
  markIntroSeenInStorage();
  router.replace("/");
}

export function completeIntroAndSignUp(router: Router) {
  markIntroSeenInStorage();
  router.replace("/signup");
}

export function completeIntroAndLogIn(router: Router) {
  markIntroSeenInStorage();
  router.replace("/login");
}
