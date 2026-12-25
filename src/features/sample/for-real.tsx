import Link from "next/link";
import type { ReactNode } from "react";

import { clothLook, type Cloth } from "@/ui/art/cloth";
import { Hoop } from "@/ui/art/hoop";
import { Place } from "@/ui/art/places";
import { NaniPicture, TogetherPicture } from "@/ui/art/scenes";

const ways: { href: string; name: string; text: string; cloth: Cloth; picture: ReactNode }[] = [
  { href: "/demo/try", name: "Tell a story", text: "Speak for half a minute in your language. Get story cards with English.", cloth: "kokum", picture: <NaniPicture /> },
  { href: "/demo/ring", name: "Make a real call", text: "Take a second phone, scan a code, and talk.", cloth: "jamun", picture: <TogetherPicture /> },
  { href: "/demo/recipe", name: "Cook from a paper", text: "Take a photo of a handwritten recipe. Get cooking cards.", cloth: "peacock", picture: <Place name="kitchen" /> },
];

/** What a visitor can try with their own voice, phones and paper. Nothing of it is made up. */
export function ForReal() {
  return (
    <section aria-labelledby="for-real">
      <h2 id="for-real" className="text-2xl md:text-3xl">
        Try it yourself, without an account
      </h2>
      <ul className="mt-4 grid gap-4 md:grid-cols-3 lg:gap-6">
        {ways.map(({ href, name, text, cloth, picture }) => (
          <li key={href}>
            <Link
              href={href}
              className={`stitched flex h-full items-center gap-4 rounded-3xl p-5 text-day no-underline transition-transform duration-150 ease-settle active:scale-[0.98] md:flex-col md:items-start lg:flex-row lg:items-center ${clothLook[cloth]}`}
            >
              <Hoop dark lamp={false} className="w-20 md:w-24">
                {picture}
              </Hoop>
              <span className="min-w-0">
                <span className="block font-heading text-xl leading-tight font-bold underline decoration-2 underline-offset-4">{name}</span>
                <span className="mt-1.5 block text-day/90">{text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
