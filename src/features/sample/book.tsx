"use client";

import { useEffect, useState, type ReactNode } from "react";

import { Book } from "@/features/book/book";
import type { BookDrawing } from "@/features/book/book-story";
import { Button, ButtonLink } from "@/ui/button";

import { findMine, forgetMine } from "./mine";
import { CrowPicture } from "./pictures";
import { child, sampleStory, sampleVoice, storyId, teller } from "./sample";

/** Meera's own idea, not the ending. The picture itself says that it is a sample. */
const meeras: BookDrawing = { id: "meera", width: 1280, height: 1600, url: "/sample/rain.svg", missing: false };

/** The real family book, with the sample story and the visitor's own drawing. The words about it stand beside it where there is room. */
export function SampleBook({ children }: { children: ReactNode }) {
  const [mine, setMine] = useState<BookDrawing | null>(null);

  useEffect(() => {
    let url = "";
    let current = true;
    void findMine().then((picture) => {
      if (!picture || !current) return;
      url = URL.createObjectURL(picture.file);
      setMine({ id: "mine", width: picture.width, height: picture.height, url, missing: false });
    });
    return () => {
      current = false;
      URL.revokeObjectURL(url);
    };
  }, []);

  const drawings = mine ? [mine, meeras] : [meeras];
  return (
    <div className="grid items-start gap-6 lg:gap-8 xl:grid-cols-[minmax(0,1fr)_16rem]">
      <Book
        role="child"
        covers={{ [storyId]: <CrowPicture card={0} /> }}
        language="en-IN"
        stories={[{ id: storyId, title: sampleStory.title, teller, day: "a winter evening", voice: sampleVoice, drawings }]}
        actions={{
          voice: async () => sampleVoice?.url ?? null,
          picture: async (id) => drawings.find((drawing) => drawing.id === id)?.url ?? null,
          remove: async () => false,
        }}
      />
      <div>
        <p className="text-soft">
          {mine ? "The first drawing is yours. It is only in this browser. " : ""}
          {child}&apos;s drawing is a made-up sample. It is {child}&apos;s own idea, not the ending. Only {teller} tells that.
        </p>
        <div className="mt-1">
          {mine ? (
            <Button
              look="quiet"
              className="-ml-3"
              onClick={() => {
                setMine(null);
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
