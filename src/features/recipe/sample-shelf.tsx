import Link from "next/link";

import { findLanguage } from "@/lib/languages";

import { sampleRecipes } from "./samples";

/** Six sample cards above the photo panels. Nothing here calls Sarvam or sends anything. */
export function SampleShelf() {
  return (
    <section aria-labelledby="sample-recipes" className="flex flex-col gap-4">
      <h2 id="sample-recipes" className="text-2xl md:text-3xl">
        Cook from a sample
      </h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6 short:grid-cols-3">
        {sampleRecipes.map((recipe) => (
          <li key={recipe.id} className="min-w-0">
            <Link
              href={`/demo/recipe/${recipe.id}`}
              className="flex h-full flex-col overflow-hidden rounded-3xl bg-sheet no-underline transition-transform duration-150 ease-settle active:scale-[0.98]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a small static WebP page */}
              <img
                src={recipe.photo.url ?? ""}
                alt=""
                width={recipe.photo.width}
                height={recipe.photo.height}
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full object-cover object-top"
              />
              <span className="flex min-w-0 flex-col gap-1 p-4">
                <span className="font-heading leading-tight font-bold wrap-anywhere">{recipe.english}</span>
                <span className="text-sm text-soft wrap-anywhere">
                  {recipe.cook}, {findLanguage(recipe.language).english}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-sm text-soft">These pages are made up, and a computer wrote them. Nothing is sent.</p>
    </section>
  );
}
