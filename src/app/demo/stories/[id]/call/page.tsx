import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SampleCall } from "@/features/sample/call";
import { SampleFrame } from "@/features/sample/frame";
import { findMoreStory, moreStories, type MoreStory } from "@/features/sample/stories";
import { GrandmotherPicture } from "@/features/sample/story-picture";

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
  return { title: story ? `${story.english}, sample call` : "Sample call" };
}

export function MoreStoryCallPage({ story }: { story: MoreStory }) {
  return (
    <SampleFrame step="The call" steps={story.steps} heading={story.english}>
      {SampleCall({
        teller: story.teller,
        child: story.child,
        language: story.story.language,
        title: story.story.title,
        questions: story.questions,
        face: <GrandmotherPicture />,
        ring: `/demo/ring?story=${story.id}`,
        draw: story.steps[3].href,
      })}
    </SampleFrame>
  );
}

export default async function Page({ params }: Props) {
  const story = await find(params);
  if (!story) notFound();
  return <MoreStoryCallPage story={story} />;
}
