import Link from "next/link";
import type { ReactNode } from "react";

import { findLanguage, htmlLang } from "@/lib/languages";
import { Hoop } from "@/ui/art/hoop";

import { SmallCrow } from "./pictures";
import { crowTitle, sampleStory, steps, teller } from "./sample";
import { moreStories, type MoreStory } from "./stories";
import { storyPictures } from "./story-picture";

type Tile = { id: string; href: string; cover: ReactNode; english: string; own: string; teller: string; language: string };

const crow: Tile = {
  id: "crow",
  href: steps[0].href,
  cover: <SmallCrow card={0} />,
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

/**
 * Every sample story, each opening at its bedtime. Six languages, six tellers, the crow first. The
 * language comes first on each tile, because it is what sets the six apart. The own title stands in
 * the phone's own font: ours for three scripts would be 250 KB for five short lines.
 */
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
                className="flex h-full flex-col items-center overflow-hidden rounded-3xl bg-sheet px-2.5 py-3 text-center text-ink no-underline shadow-[inset_0_0_0_1px_var(--color-line)] transition-transform duration-200 ease-settle hover:-translate-y-1 active:scale-[0.98] md:p-4"
              >
                <Hoop className="w-19 md:w-36 xl:w-full xl:max-w-40">{tile.cover}</Hoop>
                <span className="mt-1.5 flex min-w-0 flex-col md:mt-3 md:gap-0.5">
                  <span className="font-heading text-lg leading-snug font-bold text-leaf md:text-xl">{findLanguage(tile.language).english}</span>
                  <span className="text-base leading-tight font-semibold text-balance wrap-anywhere md:text-[1.0625rem]">{tile.english}</span>
                  <span lang={lang} dir={dir} className="mt-0.5 font-[system-ui,sans-serif] text-[0.95rem] leading-snug text-balance wrap-anywhere">
                    {tile.own}
                  </span>
                  <span className="text-[0.95rem] leading-snug text-soft wrap-anywhere">{tile.teller} tells it</span>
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
