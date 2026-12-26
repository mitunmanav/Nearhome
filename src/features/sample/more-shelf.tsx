import Link from "next/link";
import type { ReactNode } from "react";

import { findLanguage, htmlLang } from "@/lib/languages";
import { Hoop } from "@/ui/art/hoop";

import { moreStories, type MoreStory } from "./stories";
import { storyPictures } from "./story-picture";

/** The other sample stories, with the same look and press states as the recipe shelf. */
export function MoreStoriesShelf({ stories = moreStories }: { stories?: readonly MoreStory[] }) {
  if (!stories.length) return null;
  return (
    <section aria-labelledby="more-stories" className="flex flex-col gap-3">
      <h2 id="more-stories" className="text-2xl md:text-3xl">
        More stories, in more languages
      </h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5 short:grid-cols-3">
        {stories.map((story) => {
          const { lang, dir } = htmlLang(story.story.language);
          return (
            <li key={story.id} className="min-w-0">
              <Link
                href={story.steps[0].href}
                className="flex h-full flex-col overflow-hidden rounded-3xl bg-sheet p-3 text-ink no-underline transition-transform duration-150 ease-settle active:scale-[0.98] sm:p-4"
              >
                <Hoop className="mx-auto w-full">
                  <Cover story={story} />
                </Hoop>
                <span className="mt-3 flex min-w-0 flex-col gap-1">
                  <span className="font-heading leading-tight font-bold wrap-anywhere">{story.english}</span>
                  <span lang={lang} dir={dir} className="leading-snug wrap-anywhere">
                    {story.story.title}
                  </span>
                  <span className="text-sm text-soft wrap-anywhere">
                    {story.teller}, {findLanguage(story.story.language).english}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-soft">These families are made up, and a computer made the voices.</p>
    </section>
  );
}

function Cover({ story }: { story: MoreStory }): ReactNode {
  return storyPictures(story.story).pictures[0];
}
