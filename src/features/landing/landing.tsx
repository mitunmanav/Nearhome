import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { LanguageShelf } from "@/features/sample/language-shelf";
import { steps } from "@/features/sample/sample";
import { StartButton } from "@/features/sample/start-button";
import { clothLook, type Cloth } from "@/ui/art/cloth";
import { PriyaPicture } from "@/ui/art/scenes";
import { ButtonLink } from "@/ui/button";
import { ArrowIcon, RaysIcon } from "@/ui/icons";
import { Wordmark } from "@/ui/layout";
import { codeAddress, SiteLinks } from "@/ui/site-footer";
import { ThemeToggle } from "@/ui/theme-toggle";

import { description, filmAddress, questions, sarvamUses, stepTexts, tries } from "./content";
import { Hello } from "./hello";
import { RoundObject, type ObjectName } from "./objects";

const stepObjects: ObjectName[] = ["headphones", "cards", "phone", "pencil", "book"];
const tryCloths: Cloth[] = ["jamun", "peacock", "kokum"];

/** Where the four stars stand in the evening picture. */
const stars = [
  { x: "52%", y: "20%", d: "0s" },
  { x: "95%", y: "38%", d: "-2s" },
  { x: "47%", y: "55%", d: "-1s" },
  { x: "66%", y: "19%", d: "-3s" },
];

const quietLink = "inline-flex min-h-11 items-center font-semibold text-leaf underline underline-offset-4 hover:text-ink";

/** One page, top to bottom: hear it, walk it, hear it in six languages, do it yourself, and see how it works. */
export function Landing() {
  return (
    <div className="nh">
      <Hero />
      <main className="mx-auto flex w-full max-w-[84rem] flex-col gap-12 px-5 pt-6 pb-12 md:gap-16 md:px-10 md:pb-16 lg:gap-18 lg:px-14 lg:pt-3 lg:pb-18">
        <FiveSteps />
        <Part id="languages" title="In their own language">
          <LanguageShelf />
        </Part>
        <NowYou />
        <GrownUps />
        <WhereSarvamWorks />
        <Questions />
      </main>
      <footer className="bg-lilac px-5 py-7 pb-[max(1.75rem,env(safe-area-inset-bottom))] md:px-10 lg:px-14">
        <div className="mx-auto flex max-w-[76rem] flex-col items-center gap-2 md:flex-row md:justify-between">
          <Wordmark />
          <SiteLinks className="justify-center" />
        </div>
      </footer>
    </div>
  );
}

function Hero() {
  return (
    <div className="hero">
      <header className="hero-top">
        <Wordmark className="max-[374px]:gap-1.5 max-[374px]:text-xl max-[374px]:[&_svg]:size-8" />
        <div className="flex items-center gap-2">
          <Link href="/start" prefetch={false} className="inline-flex min-h-11 items-center rounded-full px-3 font-semibold text-ink no-underline transition-colors hover:text-leaf sm:px-4">
            Your family
          </Link>
          <ThemeToggle id="theme" />
        </div>
      </header>

      <div className="hero-words">
        <h1>
          Stories that stop
          <br />
          before{" "}
          <span>
            the ending.
            <svg className="underline-swing" viewBox="0 0 320 28" preserveAspectRatio="none" aria-hidden="true">
              <path d="M5 20 Q144 -4 315 24" stroke="#ffbe19" strokeWidth="9" fill="none" strokeLinecap="round" />
            </svg>
          </span>
        </h1>
        <p>
          {description[0]} <br /> {description[1]}
        </p>
        <div className="hero-actions">
          <StartButton />
          <ButtonLink href="/demo/try" look="plain">
            Tell your own
          </ButtonLink>
        </div>
        <p className="hero-note">No account. Nani and Meera are made up.</p>
        <a href={filmAddress} className="hero-film">
          Watch the film (1 minute)
        </a>
      </div>

      <div className="hero-art">
        {stars.map(({ x, y, d }) => (
          <i key={x} aria-hidden="true" className="shine" style={{ "--x": x, "--y": y, "--d": d } as CSSProperties} />
        ))}
        <Hello />
      </div>

      <svg className="hero-wave" preserveAspectRatio="none" viewBox="0 0 1536 54" aria-hidden="true">
        <path fill="var(--color-milk)" d="M0 24 Q92 0 214 28 T451 32 T694 19 T926 19 T1142 21 T1335 18 T1536 23 V54 H0Z" />
      </svg>
    </div>
  );
}

/** One part of the page. The rays stand beside a title only where there is room, so that a phone keeps it on one line. */
function Part({ id, title, rays = false, children }: { id: string; title: string; rays?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-6">
      <h2 id={id} className="mb-5 flex items-center justify-center gap-3 text-center text-[clamp(1.75rem,8vw,2.7rem)] md:mb-6 lg:mb-7 lg:text-[3.4rem]">
        {rays && <RaysIcon className="hidden h-[1em] w-[0.84em] shrink-0 text-[#ad63ee] md:block" />}
        <span>{title}</span>
        {rays && <RaysIcon className="hidden h-[1em] w-[0.84em] shrink-0 -scale-x-100 text-[#ad63ee] md:block" />}
      </h2>
      {children}
    </section>
  );
}

/** The walk, with the names and numbers that stand on top of its screens. One under the other on a phone, 3 and 2 on a tablet, one row on a laptop. */
function FiveSteps() {
  return (
    <Part id="steps" title="One story, five steps" rays>
      <ol className="walk">
        {steps.map(({ name, href }, i) => (
          <li key={name}>
            <Link href={href} className="step">
              <RoundObject name={stepObjects[i]} />
              <span className="step-words">
                <span className="step-name">
                  <span className="step-number">{i + 1}</span>
                  {name}
                </span>
                <span className="step-text">{stepTexts[i]}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </Part>
  );
}

/** What a visitor can do for real. Three patches of the same size, then a family of one's own across the page. */
function NowYou() {
  return (
    <Part id="now-you" title="Now you">
      <ul className="grid gap-4 md:grid-cols-3 lg:gap-6">
        {tries.map(({ title, text, href, object }, i) => (
          <li key={href}>
            <Link
              href={href}
              className={`stitched flex h-full items-center gap-5 rounded-3xl p-6 text-day no-underline transition-transform duration-200 ease-settle hover:-translate-y-1 active:scale-[0.98] md:flex-col md:p-7 md:text-center lg:p-9 ${clothLook[tryCloths[i]]}`}
            >
              <span className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-full bg-[#fff] md:size-32 lg:size-40">
                <RoundObject name={object} className="on-white" />
              </span>
              <span className="min-w-0">
                <span className="block font-heading text-2xl leading-tight font-bold lg:text-3xl">{title}</span>
                <span className="mt-1.5 block text-day/90 lg:text-lg">{text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link
        href="/start"
        prefetch={false}
        className="group mt-4 flex items-center justify-between gap-4 rounded-3xl bg-sheet py-3 pr-3 pl-5 text-ink no-underline shadow-[inset_0_0_0_2px_var(--color-line)] transition-[transform,box-shadow] duration-200 ease-settle hover:-translate-y-0.5 hover:shadow-[inset_0_0_0_2px_var(--color-leaf)] active:scale-[0.99] md:pr-4 md:pl-7 lg:mt-6 lg:pl-9"
      >
        <span className="min-w-0 md:flex md:items-baseline md:gap-4">
          <span className="block font-heading text-xl leading-tight font-bold md:text-2xl">Start your family.</span>
          <span className="block text-soft lg:text-lg">No email and no password.</span>
        </span>
        <span className="start-pill">
          Start
          <ArrowIcon className="size-5 transition-transform duration-200 ease-settle group-hover:translate-x-0.5" />
        </span>
      </Link>
    </Part>
  );
}

/** The second mode of the app. Old links to /#grown-ups land here. Picture and words are one group in the middle; on a phone the words go on below the picture. */
function GrownUps() {
  return (
    <section id="grown-ups" aria-labelledby="grown-ups-title" className="scroll-mt-6 rounded-[2rem] bg-mint p-5 md:px-9 md:py-7">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 md:grid-cols-[auto_minmax(0,auto)] md:justify-center md:gap-x-10 md:gap-y-0">
        <PriyaPicture className="size-20 rounded-full md:row-span-3 md:size-40" />
        <h2 id="grown-ups-title" className="text-[1.6rem] md:self-end md:text-4xl lg:text-[2.6rem]">
          Grown-ups get a story too.
        </h2>
        <p className="col-span-2 max-w-[44ch] md:col-span-1 md:col-start-2 md:mt-2 md:text-lg">Nani leaves her busy daughter Priya a few seconds, and the rest comes on a call.</p>
        <ButtonLink href="/demo/grown-ups" look="plain" className="col-span-2 justify-self-start md:col-span-1 md:col-start-2 md:mt-3 md:self-start">
          Hear Nani&apos;s note
        </ButtonLink>
      </div>
    </section>
  );
}

/**
 * For whoever wants to know what Sarvam does here. The same eleven products as in README.md.
 * A phone shows the link under the text, in two columns. That takes the table's own layout away, so
 * each part names its role, and a screen reader still finds a table.
 */
function WhereSarvamWorks() {
  return (
    <Part id="sarvam" title="Where Sarvam works">
      <p className="mb-4 text-center text-lg text-balance text-soft md:mb-5">Eleven Sarvam products, each doing one job.</p>
      <div className="uses-card">
        <table role="table" className="uses">
          <caption className="sr-only">What each Sarvam product does in Nearhome, and where to try it</caption>
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">
                Product
              </th>
              <th role="columnheader" scope="col">
                What it does
              </th>
              <th role="columnheader" scope="col" className="uses-try">
                Try it
              </th>
            </tr>
          </thead>
          {sarvamUses.map(({ group, uses }) => (
            <tbody key={group} role="rowgroup">
              <tr role="row" className="uses-group">
                <th role="rowheader" scope="rowgroup" colSpan={3}>
                  {group}
                </th>
              </tr>
              {uses.map(({ product, does, see, href }) => (
                <tr key={product} role="row">
                  <th role="rowheader" scope="row">
                    {product}
                  </th>
                  <td role="cell">{does}</td>
                  <td role="cell">
                    <Link href={href} prefetch={href === "/start" ? false : undefined} className={quietLink}>
                      {see}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="mt-4 text-center">
        <a href={codeAddress} className={quietLink}>
          See the code on GitHub
        </a>
      </p>
    </Part>
  );
}

function Questions() {
  return (
    <Part id="questions" title="Questions">
      <div className="mx-auto max-w-3xl">
        {questions.map(({ question, answer }) => (
          <details key={question} className="group border-b border-line">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-5 py-3 text-lg font-semibold md:text-xl [&::-webkit-details-marker]:hidden">
              {question}
              <span aria-hidden="true" className="relative size-5 shrink-0 text-leaf before:absolute before:inset-x-0 before:top-1/2 before:h-0.75 before:-translate-y-1/2 before:rounded-full before:bg-current after:absolute after:inset-y-0 after:left-1/2 after:w-0.75 after:-translate-x-1/2 after:rounded-full after:bg-current group-open:after:hidden" />
            </summary>
            <p className="max-w-[62ch] pb-5 text-pretty text-soft">{answer}</p>
          </details>
        ))}
        <p className="mt-4 text-center">
          <Link href="/faq" className={quietLink}>
            All questions
          </Link>
        </p>
      </div>
    </Part>
  );
}
