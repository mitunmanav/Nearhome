"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** While cards are being made: keep the page fresh, and restart the work if a server stopped halfway. */
export function useProgress(storyId: string, working: boolean) {
  const router = useRouter();

  useEffect(() => {
    if (!working) return;
    const push = () => void fetch(`/api/stories/${storyId}/work`, { method: "POST" }).catch(() => undefined);
    push();
    const look = setInterval(() => document.visibilityState === "visible" && router.refresh(), 4_000);
    const again = setInterval(push, 60_000);
    return () => {
      clearInterval(look);
      clearInterval(again);
    };
  }, [storyId, working, router]);
}
