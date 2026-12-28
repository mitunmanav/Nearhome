import Link from "next/link";
import type { ReactNode } from "react";

import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";
import { SiteFooter } from "@/ui/site-footer";

import { Contents } from "./contents";
import { contactMail, type Block, type Part } from "./text";

/** Room for the menu that stays on top on a phone or tablet, when somebody jumps to a part. */
export const landing = "scroll-mt-24 short:scroll-mt-18 lg:scroll-mt-8";

type HelpPageProps = { title: string; intro: string; note?: string; parts: Pick<Part, "id" | "title">[]; children: ReactNode };

/** The frame of the three help pages. `parts` are the places to jump to, in the order of the page. */
export function HelpPage({ title, intro, note, parts, children }: HelpPageProps) {
  return (
    <Page
      wide
      aside={
        // Leads each person to their own screen, and a visitor to the front page.
        <ButtonLink href="/open" prefetch={false} look="quiet">
          Open the app
        </ButtonLink>
      }
    >
      <header className="animate-page mb-6 max-w-3xl lg:mt-4 lg:mb-12 short:mb-3">
        <h1 className="text-[2.6rem] md:text-5xl lg:text-6xl short:text-4xl">{title}</h1>
        <p className="mt-3 max-w-[56ch] text-lg text-pretty text-soft">{intro}</p>
        {note && <p className="mt-2 max-w-[62ch] text-pretty text-soft">{note}</p>}
      </header>
      <div className="flex-1 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
        <Contents parts={parts.map(({ id, title }) => ({ id, title }))} />
        <div className="animate-page min-w-0 pt-5 lg:pt-0">{children}</div>
      </div>
      <SiteFooter />
    </Page>
  );
}

/** A heading that is also the address of its part, so that it can be shared. */
export function Heading({ id, level = 2, className = "", children }: { id: string; level?: 2 | 3; className?: string; children: ReactNode }) {
  const Tag = level === 2 ? "h2" : "h3";
  return (
    <Tag className={className}>
      {/* The room above and below is for the finger. It moves nothing. */}
      <a href={`#${id}`} className="py-2 text-current no-underline hover:underline hover:decoration-2 hover:underline-offset-4">
        {children}
      </a>
    </Tag>
  );
}

/** One part: heading above the text on a phone and a laptop, beside it on a tablet. `stacked` keeps the heading above at every width. */
export function Section({ id, title, stacked = false, children }: { id: string; title: string; stacked?: boolean; children: ReactNode }) {
  return (
    <section id={id} className={`${landing} border-t-2 border-line py-7 first:border-t-0 first:pt-0 ${stacked ? "" : "md:max-lg:grid md:max-lg:grid-cols-[14.25rem_minmax(0,1fr)] md:max-lg:gap-10"} lg:py-9`}>
      <Heading id={id} className="mb-3 text-[1.7rem] md:max-lg:text-2xl lg:mb-4 lg:text-3xl">
        {title}
      </Heading>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export const linkLook = "inline-flex min-h-11 items-center font-semibold text-leaf underline underline-offset-4 hover:text-ink";

export function Blocks({ blocks, onNight = false }: { blocks: Block[]; onNight?: boolean }) {
  return (
    <div className={`flex flex-col gap-3 ${onNight ? "text-day/90" : ""}`}>
      {blocks.map((block, i) => (
        <OneBlock key={i} block={block} />
      ))}
    </div>
  );
}

function OneBlock({ block }: { block: Block }) {
  if (typeof block === "string") return <p className="max-w-[66ch] text-pretty">{block}</p>;
  if ("list" in block) {
    return (
      <ul className="flex max-w-[66ch] list-disc flex-col gap-2 pl-5 marker:text-soft">
        {block.list.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    );
  }
  if ("rows" in block) {
    return (
      <dl className="my-1 divide-y-2 divide-line rounded-3xl bg-sheet px-5">
        {block.rows.map(({ name, text }) => (
          <div key={name} className="py-4 sm:grid sm:grid-cols-[minmax(0,2fr)_minmax(0,5fr)] sm:gap-6">
            <dt className="font-semibold">{name}</dt>
            <dd className="mt-1 text-soft sm:mt-0">{text}</dd>
          </div>
        ))}
      </dl>
    );
  }
  // Pages take these out or turn them into text first, see partsFor.
  if ("withPhone" in block || "withConnect" in block || "withoutConnect" in block) return null;
  if ("mail" in block) {
    return (
      <p>
        <a href={`mailto:${contactMail}`} className={`${linkLook} text-lg wrap-anywhere`}>
          {contactMail}
        </a>
      </p>
    );
  }
  return (
    <p className="flex flex-wrap gap-x-6">
      {block.links.map(({ label, href }) =>
        href.startsWith("/") ? (
          <Link key={href} href={href} className={linkLook}>
            {label}
          </Link>
        ) : (
          <a key={href} href={href} className={linkLook}>
            {label}
          </a>
        ),
      )}
    </p>
  );
}
