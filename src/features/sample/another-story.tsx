"use client";

import Link from "next/link";

import { useNextStory } from "./next-story";

/** The quiet way on at the end of a sample story, on a dark page. */
export function AnotherStory({ now }: { now: string }) {
  const next = useNextStory(now);
  return (
    <Link {...next} className="inline-flex min-h-13 items-center text-day/80 underline underline-offset-4">
      Another story
    </Link>
  );
}
