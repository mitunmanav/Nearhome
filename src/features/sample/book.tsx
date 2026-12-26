"use client";

import { useEffect, useState, type ReactNode } from "react";

import { Book } from "@/features/book/book";
import type { BookDrawing, BookStory } from "@/features/book/book-story";
import { drawAddress } from "@/features/draw/address";
import { Button, ButtonLink } from "@/ui/button";
import { Waiting } from "@/ui/layout";

import { findMine, findStoryDrawing, forgetMine } from "./mine";
import { SampleFrame } from "./frame";
import { forgetStory, storyDay, useMyStory } from "./my-story";
import { CrowPicture } from "./pictures";
import { child, sampleStory, sampleVoice, storyId, teller, voiceNote } from "./sample";
import { storyPictures } from "./story-picture";

/** Meera's own idea, not the ending. The picture itself says that it is a sample. */
const meeras: BookDrawing = { id: "meera", width: 1280, height: 1600, url: "/sample/rain.svg", missing: false };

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
export function SampleBookNote() {
  const my = useMyStory();
  return (
    <div className="mt-1 mb-5 grid text-soft *:col-start-1 *:row-start-1">
      <p className={my ? "invisible" : ""}>{voiceNote}</p>
      <p className={my ? "" : "invisible"}>The crow story is a sample, and a computer made its voice.</p>
    </div>
  );
}

/** The real family book, with the visitor's story first, then the sample story and the sample drawing. */
export function SampleBook({ children }: { children: ReactNode }) {
  const my = useMyStory();
  const [sampleDrawing, setSampleDrawing] = useState<BookDrawing | null>(null);
  const [myDrawing, setMyDrawing] = useState<{ key: string; drawing: BookDrawing | null } | null>(null);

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
  const sampleDrawings = sampleDrawing ? [sampleDrawing, meeras] : [meeras];
  const crow: BookStory = { id: storyId, title: sampleStory.title, teller, day: "a winter evening", voice: sampleVoice, drawings: sampleDrawings };
  const mine: BookStory | null = my
    ? { id: my.key, title: my.story.title, teller: my.story.teller, day: storyDay(my.made), voice: { url: my.url, until: my.story.stopAt }, drawings: drawing ? [drawing] : [] }
    : null;
  const stories = mine ? [mine, crow] : [crow];
  const allDrawings = [...sampleDrawings, ...(drawing ? [drawing] : [])];
  const myCover = my ? storyPictures(my.story).pictures[0] : undefined;

  return (
    <div className="grid items-start gap-6 lg:gap-8 xl:grid-cols-[minmax(0,1fr)_16rem]">
      <Book
        role="child"
        covers={{ [storyId]: <CrowPicture card={0} />, ...(mine && myCover ? { [mine.id]: myCover } : {}) }}
        language="en-IN"
        stories={stories}
        drawAt={(id) => (my && id === my.key ? "/demo/mine/draw" : drawAddress(id))}
        actions={{
          voice: async (id) => (my && id === my.key ? my.url : sampleVoice?.url ?? null),
          picture: async (id) => allDrawings.find((item) => item.id === id)?.url ?? null,
          remove: async () => false,
        }}
      />
      <div>
        <p className="text-soft">
          {my ? "Your story, its voice and its drawing are yours. They are only in this browser. " : sampleDrawing ? "Your sample drawing is yours. It is only in this browser. " : ""}
          {child}&apos;s drawing is a made-up sample. It is {child}&apos;s own idea, not the ending. Only {teller} tells that.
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
          {sampleDrawing ? (
            <Button
              look="quiet"
              className="-ml-3"
              onClick={() => {
                setSampleDrawing(null);
                void forgetMine();
              }}
            >
              Take my drawing out
            </Button>
          ) : (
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
