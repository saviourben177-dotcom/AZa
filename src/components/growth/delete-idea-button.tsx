"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteIdea } from "@/lib/actions/ideas";

export default function DeleteIdeaButton({ ideaId, redirectTo }: { ideaId: string; redirectTo?: string }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleDelete() {
    if (!confirm("Delete this idea? This can't be undone.")) return;
    startTransition(async () => {
      const target = await deleteIdea(ideaId, redirectTo);
      router.push(target);
    });
  }

  return (
    <button onClick={handleDelete} disabled={isPending} className="text-[12.5px] font-semibold text-danger disabled:opacity-50">
      {isPending ? "Deleting..." : "Delete idea"}
    </button>
  );
}
