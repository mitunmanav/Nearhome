import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";

import { MoreBedtime } from "@/features/sample/more-bedtime";
import { findMoreStory, moreStories, type MoreStory } from "@/features/sample/stories";

export const dynamicParams = false;
export const viewport: Viewport = { themeColor: "#231833" };

export function generateStaticParams() {
  return moreStories.map(({ id }) => ({ id }));
}

type Props = { params: Promise<{ id: string }> };

async function find(params: Props["params"]) {
  const { id } = await params;
  return findMoreStory(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const story = await find(params);
  return { title: story ? `${story.english}, sample bedtime` : "Sample bedtime" };
}

export function MoreStoryBedtimePage({ story }: { story: MoreStory }) {
  return <MoreBedtime story={story} />;
}

export default async function Page({ params }: Props) {
  const story = await find(params);
  if (!story) notFound();
  return <MoreStoryBedtimePage story={story} />;
}
