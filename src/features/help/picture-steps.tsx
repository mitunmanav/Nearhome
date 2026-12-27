import Link from "next/link";

import { CrowPicture } from "@/features/sample/pictures";
import { steps } from "@/features/sample/sample";
import { BookPicture, MeeraPicture, NaniPicture, PencilPicture } from "@/ui/art/scenes";
import { Hoop } from "@/ui/art/hoop";

import { storySteps } from "./how";
import { linkLook } from "./parts";

const pictures = [
  <MeeraPicture key="bedtime" />,
  <CrowPicture key="cards" card={1} />,
  <NaniPicture key="call" />,
  <PencilPicture key="draw" />,
  <BookPicture key="book" />,
];

/** The sample story in five pictures, above the nine steps for a family of your own. */
export function PictureSteps() {
  return (
    <ol className="flex flex-col gap-4">
      {storySteps.map(({ text, link }, i) => (
        <li key={steps[i].name} className="flex flex-col gap-4 rounded-3xl bg-sheet p-5 sm:flex-row sm:items-center">
          <Hoop lamp={false} done={(i + 1) / storySteps.length} closed={i === storySteps.length - 1} className="w-36 lg:w-40">
            {pictures[i]}
          </Hoop>
          <div className="min-w-0">
            <h3 className="text-xl md:text-2xl">
              {i + 1}. {steps[i].name}
            </h3>
            <p className="mt-1 max-w-[52ch] text-pretty">{text}</p>
            <Link href={steps[i].href} className={linkLook}>
              {link}
            </Link>
          </div>
        </li>
      ))}
    </ol>
  );
}
