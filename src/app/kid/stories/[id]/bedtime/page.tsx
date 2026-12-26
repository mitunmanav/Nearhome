import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";

import { freshVoice } from "@/features/kid/actions";
import { Bedtime } from "@/features/kid/bedtime";
import { bedtimeStory } from "@/features/kid/bedtime-story";
import { Place, placeFor } from "@/ui/art/places";

export const metadata: Metadata = { title: "Bedtime" };
// The bar around the page goes dark too.
export const viewport: Viewport = { themeColor: "#231833" };

export default async function BedtimePage({ params }: PageProps<"/kid/stories/[id]/bedtime">) {
  const { id } = await params;
  const story = await bedtimeStory(id);
  if (!story) notFound();
  const { title, teller, url, ask } = story;
  return <Bedtime title={title} teller={teller} url={url} ask={ask} freshUrl={freshVoice.bind(null, id)} back={`/kid/stories/${id}`} picture={<Place name={placeFor(id)} />} />;
}
