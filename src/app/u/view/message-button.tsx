"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { btn } from "@/components/aza/kit";
import { recordHref } from "@/lib/aza/record-routes";
import { startOrOpenConversation } from "@/lib/actions/messages";

export default function MessageButton({ targetId }: { targetId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      try {
        const result = await startOrOpenConversation(targetId);
        router.push(recordHref("conversation", result.conversationId));
      } catch (err: unknown) {
        if (err instanceof Error && err.message.startsWith("Not authenticated")) {
          router.push(`/login?next=${encodeURIComponent(recordHref("profile", targetId))}`);
          return;
        }
        toast.error(err instanceof Error ? err.message : "Couldn't start conversation");
      }
    });
  }

  return (
    <button disabled={isPending} onClick={handleClick} className={btn.secondary}>
      <MessageCircle className="size-4" /> Message
    </button>
  );
}
