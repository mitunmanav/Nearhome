import type { Step } from "./how";
import { Blocks, Heading, landing } from "./parts";

/**
 * The steps hang on the unfinished line of the app. It stops at "And then?", stays open until
 * the call, and the piece that closes it is lamp yellow. The evening stands on the dark.
 */
export function StorySteps({ steps }: { steps: Step[] }) {
  const first = steps.findIndex((step) => step.night);
  const last = steps.findLastIndex((step) => step.night);
  const some = (from: number, to: number) =>
    steps.slice(from, to).map((step, i) => <OneStep key={step.id} step={step} number={from + i + 1} reaches={i === 0 && from > 0 ? (steps[from - 1].line ?? "whole") : undefined} />);
  return (
    <div>
      <ol>{some(0, first)}</ol>
      <ol start={first + 1} className="-mx-5 bg-night px-5 pt-8 text-day sm:rounded-3xl md:-mx-8 md:px-8">
        {some(first, last + 1)}
      </ol>
      <ol start={last + 2} className="pt-8">
        {some(last + 1, steps.length)}
      </ol>
    </div>
  );
}

const lines = {
  whole: "border-l-4 border-current",
  gap: "border-l-4 border-dotted border-current opacity-60",
  closing: "border-l-4 border-lamp",
};

/** `reaches` is the line that comes over the edge from the step before, where day and night meet. */
function OneStep({ step: { id, title, who, blocks, night = false, line }, number, reaches }: { step: Step; number: number; reaches?: keyof typeof lines | "none" }) {
  const open = line === "gap";
  return (
    <li id={id} className={`${landing} relative grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-4 pb-9 md:max-lg:grid-cols-[2.75rem_11rem_minmax(0,1fr)] md:max-lg:gap-x-6`}>
      {reaches && reaches !== "none" && <span aria-hidden="true" className={`absolute -top-8 left-5 h-8 ${lines[reaches]}`} />}
      {line !== "none" && <span aria-hidden="true" className={`absolute top-11 bottom-0 left-5 ${lines[line ?? "whole"]}`} />}
      <span aria-hidden="true" className={`relative grid size-11 place-items-center rounded-full border-4 font-heading text-xl font-bold ${open ? "border-lamp bg-lamp text-[#300c43]" : `border-current ${night ? "bg-night" : "bg-day"}`}`}>
        {number}
      </span>
      <div className="mb-3 pt-1">
        <Heading id={id} className="text-[1.7rem] md:max-lg:text-2xl lg:text-3xl">
          {title}
        </Heading>
        <p className={`mt-1 font-semibold ${night ? "text-lamp" : "text-leaf"}`}>{who}</p>
      </div>
      <div className="col-start-2 md:max-lg:col-start-3 md:max-lg:pt-1.5">
        <Blocks blocks={blocks} onNight={night} />
      </div>
    </li>
  );
}
