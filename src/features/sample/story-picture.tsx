import type { ReactNode } from "react";

import type { KidStory } from "@/features/kid/deck";
import { isLiving, pictureFile, picturesFor, type Scene } from "@/features/story/pictures";
import { Place, type PlaceName } from "@/ui/art/places";

import { CrowPicture } from "./pictures";

const leftPlaces: PlaceName[] = ["well", "tree", "river"];

function Picture({ id, mirror }: { id: string; mirror: boolean }) {
  return (
    <span className="relative block aspect-square w-full">
      <span aria-hidden="true" className="absolute bottom-[4%] left-[15%] h-[10%] w-[70%] rounded-[50%] bg-[#000]/25 blur-[1px]" />
      <span
        aria-hidden="true"
        className={`relative block size-full bg-contain bg-center bg-no-repeat ${mirror ? "-scale-x-100" : ""}`}
        style={{ backgroundImage: `url('/nearhome/story/${pictureFile(id)}.webp')` }}
      />
    </span>
  );
}

/** The face of the other sample families' grandmothers, from the same set as their stories' pictures. */
export function GrandmotherPicture() {
  return (
    <span
      aria-hidden="true"
      className="block bg-lilac bg-no-repeat"
      style={{ backgroundImage: "url('/nearhome/story/grandmother.webp')", backgroundSize: "80%", backgroundPosition: "50% 55%" }}
    />
  );
}

/** One card's picture on the story's place. Decoration only, and one root so a hoop fills the circle. */
export function StoryPicture({ place, scene, className = "" }: { place: PlaceName; scene: Scene; className?: string }) {
  if ("crow" in scene) {
    return (
      <div aria-hidden="true" className={`relative size-full overflow-hidden ${className}`}>
        <CrowPicture card={scene.crow} className="size-full" />
      </div>
    );
  }

  const show = scene.shows;
  return (
    <div aria-hidden="true" className={`relative size-full overflow-hidden ${className}`}>
      <Place name={place} className="absolute inset-0 size-full" />
      {show.map((id, i) => {
        const one = show.length === 1;
        const atLeft = leftPlaces.includes(place);
        const style = one
          ? { width: "46%", bottom: "17%", left: atLeft ? "13%" : "27%" }
          : { width: "37%", bottom: "20%", ...(i === 0 ? { left: "13%" } : { right: "13%" }) };
        return (
          <span key={id} className="absolute block" style={style}>
            <Picture id={id} mirror={!one && i === 1 && isLiving(id)} />
          </span>
        );
      })}
    </div>
  );
}

/** The place and one picture for each card of a story, with the first for the title and cover. */
export function storyPictures(story: KidStory): { place: PlaceName; scenes: Scene[]; pictures: ReactNode[] } {
  const { place, scenes } = picturesFor(story.cards, story.language);
  const pictures = scenes.map((scene, i) => <StoryPicture key={i} place={place} scene={scene} />);
  return { place, scenes, pictures };
}
