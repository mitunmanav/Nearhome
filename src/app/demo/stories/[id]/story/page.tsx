import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MoreCards } from "@/features/sample/more-cards";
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
  return { title: story ? `${story.english}, sample story` : "Sample story" };
}

export function MoreStoryCardsPage({ story }: { story: MoreStory }) {
  return <MoreCards story={story} />;
}

export default async function Page({ params }: Props) {
  const story = await find(params);
  if (!story) notFound();
  return <MoreStoryCardsPage story={story} />;
}
