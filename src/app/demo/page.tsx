import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { SampleFrame } from "@/features/sample/frame";
import { MoreStoriesShelf } from "@/features/sample/more-shelf";
import { CrowPicture } from "@/features/sample/pictures";
import { child, sampleStory, steps, teller } from "@/features/sample/sample";
import { StartButton } from "@/features/sample/start-button";
import type { Cloth } from "@/ui/art/cloth";
import { Hoop } from "@/ui/art/hoop";
import { BookPicture, MeeraPicture, NaniPicture, PencilPicture } from "@/ui/art/scenes";
import { ButtonLink } from "@/ui/button";
import { SiteFooter } from "@/ui/site-footer";

export const metadata: Metadata = { title: "Sample family" };

/** What a visitor can do for real, with their own voice, phones or paper. Each sits in the step it belongs to. */
type Try = { href: string; label: string };

const what: { text: string; cloth: Cloth; picture: ReactNode; really?: Try }[] = [
  { text: `The room goes dark. ${teller} tells a story, and stops just before the ending.`, cloth: "jamun", picture: <MeeraPicture />, really: { href: "/demo/try", label: "Tell your own story" } },
  { text: `In the morning ${child} reads it again, in English and in Hindi, and learns 3 words.`, cloth: "peacock", picture: <CrowPicture card={1} /> },
  { text: `“And then?” Only ${teller} knows, so ${child} calls.`, cloth: "kokum", picture: <NaniPicture />, really: { href: "/demo/ring", label: "Make a real call" } },
  { text: "After the call, the child draws how it ended. You can draw too.", cloth: "indigo", picture: <PencilPicture /> },
  { text: "Stories and drawings stay together, for the family only.", cloth: "jamun", picture: <BookPicture />, really: { href: "/demo/recipe", label: "Cook from a recipe" } },
];

/**
 * Where a stranger starts. It says what comes, and that all of it is made up. The five steps hang
 * on one thread on a phone, make a quilt on a tablet, and stand in one strip on a laptop.
 */
export default function Sample() {
  return (
    <SampleFrame>
      <div className="animate-page flex flex-1 flex-col gap-8 lg:justify-center lg:gap-10 lg:pb-6">
        <div className="grid items-center gap-x-10 gap-y-6 md:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-20">
          <div>
            <h1 className="text-[clamp(2.3rem,11vw,2.9rem)] leading-[1.03] md:text-6xl lg:text-7xl short:text-4xl">Meet a sample family</h1>
            <p className="mt-3 max-w-[46ch] text-lg text-soft lg:text-xl">
              {child} and {teller} are made up. Walk through one of their stories and see how Nearhome works. You need no account.
            </p>
            <div className="mt-6">
              <StartButton />
            </div>
          </div>
          <figure className="hidden text-center md:block">
            <Hoop className="mx-auto w-60 lg:w-[min(22rem,38dvh)] short:w-40">
              <CrowPicture card={0} />
            </Hoop>
            <figcaption className="mt-2 font-heading text-lg font-bold short:hidden">{sampleStory.title}</figcaption>
          </figure>
        </div>

        <ol className="grid gap-y-3 max-md:relative max-md:before:absolute max-md:before:inset-y-12 max-md:before:left-[2.9rem] max-md:before:border-l-2 max-md:before:border-dashed max-md:before:border-ink/30 md:grid-cols-6 md:gap-4 lg:grid-cols-5 short:grid-cols-6">
          {steps.map(({ name, href }, i) => (
            <li key={name} className={`relative flex flex-col gap-1 lg:col-span-1 ${i < 2 ? "md:col-span-3" : "md:col-span-2"} ${i < 2 ? "short:col-span-3" : "short:col-span-2"}`}>
              <Link
                href={href}
                className={`flex flex-1 items-center gap-4 rounded-3xl py-2 text-ink no-underline transition-transform duration-150 ease-settle active:scale-[0.98] md:gap-5 md:p-6 md:text-day lg:flex-col lg:items-start lg:p-5 ${i < 2 ? "" : "md:flex-col md:items-start"} md:stitched ${step[what[i].cloth]}`}
              >
                <span className="shrink-0 rounded-full bg-day md:hidden">
                  <Hoop lamp={false} className="w-24">
                    {what[i].picture}
                  </Hoop>
                </span>
                <Hoop dark lamp={false} className={`hidden md:block ${i < 2 ? "w-32 lg:w-28" : "w-28"} short:w-24`}>
                  {what[i].picture}
                </Hoop>
                <span className="min-w-0">
                  <span className="block font-heading text-xl leading-tight font-bold">{name}</span>
                  <span className="mt-1 block text-soft md:text-day/90 lg:text-base">{what[i].text}</span>
                </span>
              </Link>
              {what[i].really ? (
                // Beside the thread on a phone, under the cloth from a tablet on. Nothing in it is made up.
                <Link href={what[i].really.href} className="ml-28 inline-flex min-h-12 items-center self-start font-semibold text-leaf underline underline-offset-4 md:ml-2">
                  {what[i].really.label}
                </Link>
              ) : (
                <span aria-hidden="true" className="hidden min-h-12 md:block" />
              )}
            </li>
          ))}
        </ol>
        <MoreStoriesShelf />
        {/* After the children's thread, the second mode in one line. */}
        <p className="text-lg">
          <span className="font-heading font-bold">Grown-ups get a story too.</span> {teller} leaves her busy daughter a few seconds, and the rest comes on a call.{" "}
          <Link href="/demo/grown-ups" className="inline-flex min-h-12 items-center font-semibold text-leaf underline underline-offset-4">
            See how
          </Link>
        </p>
      </div>
      <section className="mt-10 border-t-2 border-line pt-6">
        <h2 className="font-heading text-2xl font-bold md:text-3xl">Make a family of your own.</h2>
        <p className="mt-2 max-w-[52ch] text-soft">No email and no password. Say the names, send Nani a link, and record on this phone.</p>
        <div className="mt-4">
          <ButtonLink href="/start" look="plain">
            Start your family
          </ButtonLink>
        </div>
      </section>
      <SiteFooter />
    </SampleFrame>
  );
}

/** The cloth shows from tablet width on. On a phone five of them would be too loud. */
const step: Record<Cloth, string> = {
  indigo: "md:bg-indigo md:print-dots",
  peacock: "md:bg-peacock md:print-waves",
  jamun: "md:bg-jamun md:print-leaves",
  kokum: "md:bg-kokum md:print-stars",
};
