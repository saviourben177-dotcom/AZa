"use client";

import { useDeepLinks } from "@/lib/use-deep-links";

/** Renders nothing — just mounts the auth deep-link listener. */
export default function DeepLinkMount() {
  useDeepLinks();
  return null;
}
