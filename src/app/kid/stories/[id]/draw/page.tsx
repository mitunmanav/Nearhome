import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { Draw } from "@/features/draw/draw";
import { requireRole } from "@/features/family/queries";
import { serverClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Draw the ending" };

export default async function DrawPage({ params }: PageProps<"/kid/stories/[id]/draw">) {
  const { me, people } = await requireRole("child", "parent");
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();

  const db = await serverClient();
  const { data: story } = await db
    .from("stories")
    .select("teller_id")
    .eq("id", id)
    .eq("family_id", me.family_id)
    .eq("kind", "story")
    .eq("status", "ready")
    .not("approved_at", "is", null)
    .maybeSingle();
  if (!story) notFound();

  const teller = people.find((p) => p.id === story.teller_id);
  return <Draw place={{ familyId: me.family_id, storyId: id, saverId: me.id }} back={`/kid/stories/${id}`} rests={!teller || teller.calls_off} />;
}
