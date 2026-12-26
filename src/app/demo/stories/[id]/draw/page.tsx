import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MoreDraw } from "@/features/sample/more-draw";
import { findMoreStory, moreStories, type MoreStory } from "@/features/sample/stories";

export const dynamicParams = false;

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
  return { title: story ? `${story.english}, sample draw` : "Draw the sample ending" };
}

export function MoreStoryDrawPage({ story }: { story: MoreStory }) {
  return <MoreDraw story={story} />;
}

export default async function Page({ params }: Props) {
  const story = await find(params);
  if (!story) notFound();
  return <MoreStoryDrawPage story={story} />;
}
