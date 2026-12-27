import Link from "next/link";
import type { ReactNode } from "react";

import { findLanguage, htmlLang } from "@/lib/languages";
import { Hoop } from "@/ui/art/hoop";

import { CrowPicture } from "./pictures";
import { crowTitle, sampleStory, steps, teller } from "./sample";
import { moreStories, type MoreStory } from "./stories";
import { storyPictures } from "./story-picture";

type Tile = { id: string; href: string; cover: ReactNode; english: string; own: string; teller: string; language: string };

const crow: Tile = {
  id: "crow",
  href: steps[0].href,
  cover: <CrowPicture card={0} />,
  english: sampleStory.title,
  own: crowTitle,
  teller,
  language: sampleStory.language,
};

const tileOf = (story: MoreStory): Tile => ({
  id: story.id,
  href: story.steps[0].href,
  cover: storyPictures(story.story).pictures[0],
  english: story.english,
  own: story.story.title,
  teller: story.teller,
  language: story.story.language,
});

/** Every sample story, each opening at its bedtime. Six languages, six tellers, the crow first. */
export function LanguageShelf({ stories = moreStories }: { stories?: readonly MoreStory[] }) {
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-6 short:grid-cols-3">
        {[crow, ...stories.map(tileOf)].map((tile) => {
          const { lang, dir } = htmlLang(tile.language);
          return (
            <li key={tile.id} className="min-w-0">
              <Link
                href={tile.href}
                className="flex h-full flex-col overflow-hidden rounded-3xl bg-sheet p-3 text-ink no-underline shadow-[inset_0_0_0_1px_var(--color-line)] transition-transform duration-200 ease-settle hover:-translate-y-1 active:scale-[0.98] sm:p-4"
              >
                <Hoop className="mx-auto w-full max-w-56">{tile.cover}</Hoop>
                <span className="mt-3 flex min-w-0 flex-col gap-1">
                  <span className="font-heading text-lg leading-tight font-bold wrap-anywhere">{tile.english}</span>
                  <span lang={lang} dir={dir} className="leading-snug wrap-anywhere">
                    {tile.own}
                  </span>
                  <span className="text-[0.95rem] text-soft wrap-anywhere">
                    {tile.teller}, {findLanguage(tile.language).english}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-center text-soft">Voice by Sarvam. The families are made up.</p>
    </>
  );
}
