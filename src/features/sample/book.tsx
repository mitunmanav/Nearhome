"use client";

import { useEffect, useState, type ReactNode } from "react";

import { Book } from "@/features/book/book";
import type { BookDrawing, BookStory } from "@/features/book/book-story";
import { drawAddress } from "@/features/draw/address";
import type { Cloth } from "@/ui/art/cloth";
import { clothOf } from "@/ui/art/places";
import { Button, ButtonLink } from "@/ui/button";
import { Waiting } from "@/ui/layout";

import { findMine, findSampleDrawing, findStoryDrawing, forgetMine, forgetSampleDrawing } from "./mine";
import { SampleFrame } from "./frame";
import { forgetStory, storyDay, useMyStory } from "./my-story";
import { CrowPicture } from "./pictures";
import { child, crowTitle, sampleStory, sampleVoice, storyId, teller, voiceNote } from "./sample";
import { moreStories, type MoreStory } from "./stories";
import { storyPictures } from "./story-picture";

/** Meera's own idea, not the ending. The picture itself says that it is a sample. */
const meeras: BookDrawing = { id: "meera", width: 1280, height: 1600, url: "/sample/rain.svg", missing: false };
const sampleDay = "a winter evening";

/** The frame of the book. Its steps follow the visitor's story when this browser has one. */
export function SampleBookFrame({ children }: { children: ReactNode }) {
  const my = useMyStory();
  return (
    <SampleFrame step="Family book" mine={Boolean(my)}>
      {children}
    </SampleFrame>
  );
}

/** The line under "Family book", true for the voice that is in the book. Both lines share a place so the page doesn't jump. */
export function SampleBookNote({ more = moreStories }: { more?: readonly MoreStory[] }) {
  const my = useMyStory();
  if (more.length > 0) {
    return (
      <div className="mt-1">
        <p className="text-soft">The sample stories are made up. Voice by Sarvam.</p>
      </div>
    );
  }
  return (
    <div className="mt-1 grid text-soft *:col-start-1 *:row-start-1">
      <p className={my ? "invisible" : ""}>{voiceNote}</p>
      <p className={my ? "" : "invisible"}>The crow story is a sample. Voice by Sarvam.</p>
    </div>
  );
}

/** The other sample stories as the book shows them, after the crow story. */
export function moreBookStories(more: readonly MoreStory[], drawings: Readonly<Record<string, BookDrawing>>): BookStory[] {
  return more.map((story) => {
    const drawing = drawings[story.id];
    return {
      id: story.id,
      title: story.story.title,
      english: story.english,
      teller: story.teller,
      day: sampleDay,
      voice: story.voice,
      drawings: drawing ? [drawing] : [],
    };
  });
}

/** The cloth of each other sample story, the same as on its story cards. */
export const moreBookCloths = (more: readonly MoreStory[]): Record<string, Cloth> =>
  Object.fromEntries(more.map((story) => [story.id, clothOf(storyPictures(story.story).place)]));

/** The cover of each other sample story: its first picture. */
export function moreBookCovers(more: readonly MoreStory[]): Record<string, ReactNode> {
  return Object.fromEntries(more.map((story) => [story.id, storyPictures(story.story).pictures[0]]));
}

/**
 * The visitor's story first, then the samples. A visitor who used Nani's sample recording has the
 * crow already, as their own story, so the sample crow would only be the same one again.
 */
export const booksOrder = (mine: BookStory | null, crow: BookStory, more: BookStory[], sameStory: boolean): BookStory[] =>
  mine ? (sameStory ? [mine, ...more] : [mine, crow, ...more]) : [crow, ...more];

/** The real family book, with the visitor's story first, then the sample stories and their drawings. */
export function SampleBook({ children, more = moreStories }: { children: ReactNode; more?: readonly MoreStory[] }) {
  const my = useMyStory();
  const [sampleDrawing, setSampleDrawing] = useState<BookDrawing | null>(null);
  const [myDrawing, setMyDrawing] = useState<{ key: string; drawing: BookDrawing | null } | null>(null);
  const [moreDrawings, setMoreDrawings] = useState<Record<string, BookDrawing>>({});

  useEffect(() => {
    let url = "";
    let current = true;
    void findMine().then((picture) => {
      if (!picture || !current) return;
      url = URL.createObjectURL(picture.file);
      setSampleDrawing({ id: "mine", width: picture.width, height: picture.height, url, missing: false });
    });
    return () => {
      current = false;
      URL.revokeObjectURL(url);
    };
  }, []);

  useEffect(() => {
    let current = true;
    const urls: string[] = [];
    const load = async () => {
      const found: Record<string, BookDrawing> = {};
      for (const story of more) {
        const picture = await findSampleDrawing(story.id).catch(() => undefined);
        if (!picture || !current) continue;
        const url = URL.createObjectURL(picture.file);
        urls.push(url);
        found[story.id] = { id: `more-${story.id}`, width: picture.width, height: picture.height, url, missing: false };
      }
      if (current) setMoreDrawings(found);
    };
    void load();
    return () => {
      current = false;
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [more]);

  const myKey = my?.key;
  useEffect(() => {
    if (!myKey) return;
    let url = "";
    let current = true;
    void findStoryDrawing(myKey).then((picture) => {
      if (!current) return;
      if (!picture) return setMyDrawing({ key: myKey, drawing: null });
      url = URL.createObjectURL(picture.file);
      setMyDrawing({ key: myKey, drawing: { id: "story", width: picture.width, height: picture.height, url, missing: false } });
    });
    return () => {
      current = false;
      URL.revokeObjectURL(url);
    };
  }, [myKey]);

  if (my === undefined || (my && myDrawing?.key !== my.key)) {
    return <Waiting label="Looking for your story" className="h-96" />;
  }

  const drawing = my && myDrawing?.key === my.key ? myDrawing.drawing : null;
  // The sample recording is the crow story itself, so the visitor's story stands for it and takes over what they drew for it.
  const withoutCrow = Boolean(my?.sampleVoice);
  const sampleDrawings = withoutCrow ? [] : sampleDrawing ? [sampleDrawing, meeras] : [meeras];
  const mineDrawings = [drawing, withoutCrow ? sampleDrawing : null].filter((one) => one !== null);
  const crow: BookStory = { id: storyId, title: crowTitle, english: sampleStory.title, teller, day: sampleDay, voice: sampleVoice, drawings: sampleDrawings };
  const mine: BookStory | null = my
    ? { id: my.key, title: my.story.title, teller: my.story.teller, day: storyDay(my.made), voice: { url: my.url, until: my.story.stopAt }, drawings: mineDrawings }
    : null;
  const extra = moreBookStories(more, moreDrawings);
  const stories = booksOrder(mine, crow, extra, withoutCrow);
  const allDrawings = [...sampleDrawings, ...mineDrawings, ...Object.values(moreDrawings)];
  const myPictures = my ? storyPictures(my.story) : undefined;
  const myCover = myPictures?.pictures[0];
  const myCloth = myPictures?.scenes[0] && "crow" in myPictures.scenes[0] ? "peacock" : myPictures && clothOf(myPictures.place);
  const sampleDrawingCount = (sampleDrawing ? 1 : 0) + Object.keys(moreDrawings).length;

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <Book
        role="child"
        covers={{ [storyId]: <CrowPicture card={0} />, ...moreBookCovers(more), ...(mine && myCover ? { [mine.id]: myCover } : {}) }}
        shelf={{ [storyId]: "peacock", ...moreBookCloths(more), ...(mine && myCloth ? { [mine.id]: myCloth } : {}) }}
        language="en-IN"
        stories={stories}
        drawAt={(id) => {
          if (my && id === my.key) return "/demo/mine/draw";
          const one = more.find((story) => story.id === id);
          return one ? one.steps[3].href : drawAddress(id);
        }}
        actions={{
          voice: async (id) => {
            if (my && id === my.key) return my.url;
            const one = more.find((story) => story.id === id);
            return one ? one.voice.url : (sampleVoice?.url ?? null);
          },
          picture: async (id) => allDrawings.find((item) => item.id === id)?.url ?? null,
          remove: async () => false,
        }}
      />
      <div className="max-w-[62ch]">
        <p className="text-soft">
          {my
            ? "Your story, its voice and its drawing are yours. They are only in this browser. "
            : sampleDrawingCount === 1
              ? "Your sample drawing is yours. It is only in this browser. "
              : sampleDrawingCount > 1
                ? "Your sample drawings are yours. They are only in this browser. "
                : ""}
          {!withoutCrow && (
            <>
              {child}&apos;s drawing is a made-up sample. It is {child}&apos;s own idea, not the ending. Only {teller} tells that.
            </>
          )}
        </p>
        <div className="mt-1 flex flex-col items-start">
          {my && (
            <Button
              look="quiet"
              className="-ml-3"
              onClick={() => {
                void forgetStory();
              }}
            >
              Take my story out
            </Button>
          )}
          {sampleDrawingCount > 0 ? (
            <Button
              look="quiet"
              className="-ml-3"
              onClick={() => {
                setSampleDrawing(null);
                setMoreDrawings({});
                void forgetMine();
                for (const story of more) void forgetSampleDrawing(story.id);
              }}
            >
              Take my drawing out
            </Button>
          ) : withoutCrow ? null : (
            <ButtonLink href="/demo/draw" look="quiet" className="-ml-3">
              Draw your own idea
            </ButtonLink>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
