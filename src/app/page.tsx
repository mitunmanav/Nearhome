import type { Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { clothLook, type Cloth } from "@/ui/art/cloth";
import { DrawingScene, RingScene } from "@/ui/art/features";
import { Hoop } from "@/ui/art/hoop";
import { EveningTall, EveningWide, MeeraPicture, NaniPicture, TogetherPicture } from "@/ui/art/scenes";
import { ButtonLink } from "@/ui/button";
import { Wordmark } from "@/ui/layout";
import { SiteFooter } from "@/ui/site-footer";

export const viewport: Viewport = { themeColor: "#34418f" };

const idea = "A grandmother tells a story into her phone. In another home a child hears it in bed. The thread between them stops just before it arrives: the ending is told on a call.";

/**
 * Three pictures of one evening. A phone shows both of them in one round hoop. An upright tablet has
 * the evening above the words. On a wide screen the words stand in its sky, and the room below them
 * grows with the picture, so the buttons never cover her.
 */
export default function Welcome() {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="relative isolate flex flex-col overflow-hidden bg-indigo print-dots text-day [&_:focus-visible]:outline-day lg:min-h-[min(54rem,90svh)] short:min-h-0">
        <header className="mx-auto flex w-full max-w-[82rem] items-center justify-between gap-4 px-5 pt-[max(1rem,env(safe-area-inset-top))] md:px-10 lg:px-14 short:pt-2">
          <Wordmark />
          <ButtonLink href="/start?have=account" look="quiet" className="-mr-3 text-day! hover:text-sheet">
            Sign in
          </ButtonLink>
        </header>

        <EveningTall className="hidden h-[min(46svh,36rem)] w-full md:block lg:hidden short:hidden" />
        <EveningWide className="absolute inset-x-0 bottom-0 -z-10 hidden h-[70%] w-full overflow-visible lg:block short:hidden" />

        <main className="mx-auto grid w-full max-w-[82rem] gap-x-12 px-5 pt-5 pb-9 md:grid-cols-2 md:bg-ink/15 md:px-10 md:py-12 lg:block lg:bg-transparent lg:px-14 lg:pt-8 lg:pb-[20vw] short:grid short:grid-cols-[minmax(0,1fr)_auto] short:bg-transparent short:py-3">
          <h1 className="max-w-[12ch] text-[clamp(2.3rem,11.5vw,3.2rem)] leading-[1.02] tracking-[-0.02em] md:text-6xl lg:text-[clamp(3.4rem,8.5svh,4rem)] xl:text-[clamp(3.4rem,8.5svh,5rem)] short:text-[2.6rem]">Stories that stop before the ending</h1>
          <div className="contents md:block lg:max-w-[27rem] short:contents">
            <p className="mt-3 max-w-[36ch] text-lg text-day/90 md:mt-0 lg:mt-5 lg:text-xl short:col-start-1 short:mt-2 short:text-base">
              Grandparents tell a story in their own language. Kids hear it at bedtime, then call to learn how it ends.
            </p>
            <div role="img" aria-label={idea} className="mx-auto my-4 md:m-0 md:block short:col-start-2 short:row-span-3 short:row-start-1 short:self-center">
              <Hoop dark className="w-[min(82vw,36svh,calc(100svh-26rem))] md:hidden short:block short:w-[min(18rem,70svh)]">
                <TogetherPicture />
              </Hoop>
            </div>
            <div className="mt-1 grid gap-3 min-[430px]:grid-cols-2 md:mt-6 md:grid-cols-1 lg:mt-7 lg:flex short:mt-3 short:flex short:justify-start">
              <ButtonLink href="/start" className="whitespace-nowrap">Start your family</ButtonLink>
              <ButtonLink href="/demo" look="light" className="whitespace-nowrap bg-indigo">
                See a sample story
              </ButtonLink>
            </div>
          </div>
        </main>
      </div>

      <section aria-label="How it goes" className="mx-auto w-full max-w-[82rem] flex-1 px-5 pt-8 pb-10 md:px-10 md:pt-10 lg:px-14">
        {/* One evening in five steps. The call and the drawing are its two big moments, so they get the large pictures. */}
        <ol className="grid gap-4 md:grid-cols-6 lg:gap-6">
          <Patch cloth="kokum" picture={<NaniPicture />} title="Nani tells a story">
            In her own language, into her phone. She stops just before the ending.
          </Patch>
          <Patch cloth="jamun" picture={<MeeraPicture />} title="Meera hears it in bed">
            The screen goes dark. The voice stops at the best part.
          </Patch>
          <Patch cloth="peacock" title="“And then?”">
            Only Nani knows how it ends. So Meera asks her.
          </Patch>
          <Patch cloth="jamun" scene={<RingScene className={bigPicture} />} title="She calls Nani">
            Nani tells the ending, and nobody else listens. A phone with buttons works too.
          </Patch>
          <Patch cloth="indigo" scene={<DrawingScene className={bigPicture} />} title="Meera draws the ending">
            The drawing closes the line. It goes into the family book, next to Nani&apos;s voice.
          </Patch>
        </ol>
        <p className="mt-6">
          <ButtonLink href="/demo" look="plain" className="min-h-14 text-lg">
            Walk through a sample story
          </ButtonLink>
        </p>
        {/* The second mode stays one line, so the story keeps the page. */}
        <p className="mt-8 max-w-[60ch] text-lg">
          <span className="font-heading font-bold">Grown-ups too.</span> Nani can leave her busy daughter a few seconds that stop before the best part.{" "}
          <Link href="/demo/grown-ups" className="font-semibold text-leaf underline underline-offset-4">
            See how
          </Link>
        </p>
        <p className="mt-6 max-w-[75ch] text-soft">Only your family can open your family&apos;s stories. A parent hears each one first.</p>
        <SiteFooter />
      </section>
    </div>
  );
}

const bigPicture = "h-auto w-full max-w-[26rem] self-center md:max-w-none lg:max-h-[19rem] short:max-w-[20rem]";

/**
 * A row on a phone, an upright patch on a tablet, and a wide one on a laptop. A `scene` patch takes
 * half the width from a tablet on, with its large picture above the words.
 */
function Patch({ cloth, picture, scene, title, children }: { cloth: Cloth; picture?: ReactNode; scene?: ReactNode; title: string; children: ReactNode }) {
  if (scene)
    return (
      <li className={`stitched flex flex-col gap-4 overflow-hidden rounded-3xl p-5 text-day md:col-span-3 md:p-7 lg:gap-5 ${clothLook[cloth]}`}>
        {scene}
        <div className="min-w-0">
          <h2 className="text-2xl md:text-3xl">{title}</h2>
          <p className="mt-1.5 text-day/90">{children}</p>
        </div>
      </li>
    );
  return (
    <li className={`stitched flex items-center gap-4 rounded-3xl p-5 text-day md:col-span-2 md:flex-col md:items-start md:p-7 lg:flex-row lg:items-center lg:gap-6 ${clothLook[cloth]}`}>
      <Hoop dark lamp={!picture} className="w-24 md:w-32 xl:w-36">
        {picture}
      </Hoop>
      <div className="min-w-0">
        <h2 className="text-2xl">{title}</h2>
        <p className="mt-1.5 text-day/90">{children}</p>
      </div>
    </li>
  );
}
