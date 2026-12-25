import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";

import { askFor } from "@/features/ask/ask-for";
import { freshVoice } from "@/features/kid/actions";
import { Bedtime } from "@/features/kid/bedtime";
import { bedtimeStory } from "@/features/kid/bedtime-story";

export const metadata: Metadata = { title: "Bedtime" };
// The bar around the page goes dark too.
export const viewport: Viewport = { themeColor: "#17143a" };

export default async function BedtimePage({ params }: PageProps<"/kid/stories/[id]/bedtime">) {
  const { id } = await params;
  const story = await bedtimeStory(id);
  if (!story) notFound();
  const { title, teller, url, language } = story;
  return <Bedtime title={title} teller={teller} url={url} ask={await askFor(id, language)} freshUrl={freshVoice.bind(null, id)} back={`/kid/stories/${id}`} />;
}
