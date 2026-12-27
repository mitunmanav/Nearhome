import type { PlaceName } from "@/ui/art/places";

import { englishOf } from "./card-english";

/** One card's picture: either two or fewer of our pictures, or one of the crow story's own panels. */
export type Scene = { shows: string[] } | { crow: 0 | 1 | 2 | 3 };

export type PictureCard = { text_english: string | null; text_original: string };

type Words = readonly (readonly [id: string, words: readonly string[]])[];

/** Living things, in the order they are checked. Crow uses our own panels, not a story file. */
const livingWords: Words = [
  ["crow", ["crow", "raven"]],
  ["bird", ["bird", "sparrow", "pigeon", "dove", "cuckoo", "nightingale"]],
  ["parrot", ["parrot"]],
  ["peacock", ["peacock", "peahen"]],
  ["owl", ["owl"]],
  ["duck", ["duck", "duckling"]],
  ["swan", ["swan", "goose", "geese"]],
  ["rooster", ["rooster", "hen", "chicken"]],
  ["eagle", ["eagle", "hawk", "vulture"]],
  ["lion", ["lion", "lioness"]],
  ["tiger", ["tiger", "tigress"]],
  ["elephant", ["elephant"]],
  ["monkey", ["monkey"]],
  ["rabbit", ["rabbit", "hare", "bunny"]],
  ["fox", ["fox", "jackal"]],
  ["wolf", ["wolf", "wolves"]],
  ["bear", ["a bear", "the bear", "bears"]],
  ["deer", ["deer", "stag", "fawn"]],
  ["cow", ["cow", "calf", "calves"]],
  ["ox", ["ox", "oxen", "bull", "bullock", "buffalo"]],
  ["goat", ["goat"]],
  ["sheep", ["sheep", "lamb"]],
  ["donkey", ["donkey"]],
  ["horse", ["horse", "pony"]],
  ["camel", ["camel"]],
  ["dog", ["dog", "puppy"]],
  ["cat", ["cat", "kitten"]],
  ["mouse", ["mouse", "mice", "rat"]],
  ["squirrel", ["squirrel"]],
  ["pig", ["pig"]],
  ["snake", ["snake", "serpent", "cobra"]],
  ["turtle", ["turtle", "tortoise"]],
  ["crocodile", ["crocodile", "alligator"]],
  ["frog", ["frog", "toad"]],
  ["fish", ["fish"]],
  ["ant", ["ant"]],
  ["bee", ["bee", "honeybee"]],
  ["butterfly", ["butterfly"]],
  ["grandfather", ["grandfather", "grandpa", "old man"]],
  ["grandmother", ["grandmother", "grandma", "granny", "old woman", "old lady"]],
  ["farmer", ["farmer"]],
  ["king", ["king", "prince", "emperor"]],
  ["queen", ["queen", "princess"]],
  ["baby", ["baby"]],
  ["boy", ["boy", "son", "brother", "grandson"]],
  ["girl", ["girl", "daughter", "sister", "granddaughter"]],
  ["man", ["man", "men", "father", "husband", "uncle", "merchant", "woodcutter", "hunter"]],
  ["woman", ["woman", "women", "mother", "wife", "aunt"]],
  ["ghost", ["ghost"]],
  ["dragon", ["dragon"]],
];

/** Things, strong ones first and the weak ones from mountain on. */
const thingWords: Words = [
  ["mango", ["mango"]],
  ["banana", ["banana"]],
  ["apple", ["apple"]],
  ["grapes", ["grape"]],
  ["coconut", ["coconut"]],
  ["sweet", ["sweets", "candy", "laddu"]],
  ["bread", ["bread", "roti", "chapati"]],
  ["rice", ["rice"]],
  ["milk", ["milk"]],
  ["honey", ["honey"]],
  ["egg", ["egg"]],
  ["pot", ["pot", "pitcher", "jug", "jar"]],
  ["basket", ["basket"]],
  ["crown", ["crown"]],
  ["coin", ["coin", "money"]],
  ["gem", ["gem", "jewel", "diamond"]],
  ["key", ["a key", "the key", "keys"]],
  ["letter", ["letter"]],
  ["book", ["a book", "the book", "books"]],
  ["bell", ["bell"]],
  ["lamp", ["lamp", "diya"]],
  ["drum", ["drum"]],
  ["kite", ["kite"]],
  ["ball", ["a ball", "the ball", "balls"]],
  ["umbrella", ["umbrella"]],
  ["axe", ["axe"]],
  ["rope", ["rope"]],
  ["gift", ["gift"]],
  ["shoe", ["shoe", "sandal", "boot"]],
  ["boat", ["boat"]],
  ["train", ["a train", "the train", "by train", "trains"]],
  ["car", ["car"]],
  ["bicycle", ["bicycle", "cycle"]],
  ["fire", ["fire"]],
  ["flower", ["flower"]],
  ["seedling", ["seed", "sapling", "a plant", "the plant", "plants"]],
  ["temple", ["temple"]],
  ["castle", ["castle", "palace"]],
  ["hut", ["hut", "cottage"]],
  ["mountain", ["mountain"]],
  ["snow", ["snow"]],
  ["rain", ["rain"]],
  ["cloud", ["cloud"]],
  ["moon", ["moon"]],
  ["star", ["a star", "the star", "stars"]],
  ["sun", ["the sun"]],
  ["tree", ["tree"]],
  ["house", ["house", "home"]],
  ["water", ["water"]],
];

const weak = new Set(thingWords.slice(thingWords.findIndex(([id]) => id === "mountain")).map(([id]) => id));

const placeWords: readonly (readonly [PlaceName, readonly string[]])[] = [
  ["well", ["a well", "the well", "old well", "deep well", "wells"]],
  ["bridge", ["bridge", "railway", "a train", "the train", "by train", "trains"]],
  ["river", ["river", "stream", "boat", "sea", "ocean"]],
  ["pond", ["pond", "lake"]],
  ["tree", ["tree", "forest", "jungle", "woods", "garden"]],
  ["roofs", ["town", "city", "roof", "market", "street"]],
  ["yard", ["house", "home", "courtyard", "yard", "village", "palace", "room"]],
];

/** What the place already shows is left out of the pictures on it. */
const hiddenOnPlace: Partial<Record<PlaceName, readonly string[]>> = {
  tree: ["tree"],
  yard: ["house", "hut", "moon"],
  roofs: ["house", "hut", "kite"],
  river: ["water", "boat"],
  pond: ["water"],
  well: ["water", "moon"],
  bridge: ["train"],
  hills: ["mountain"],
};

const fileNames: Record<string, string> = { king: "prince", queen: "princess" };
const livingIds = new Set(livingWords.map(([id]) => id));

/** Every picture in public/nearhome/story/ has one of these ids. Crow is not one of them. */
export const pictureIds = [...livingWords.map(([id]) => id).filter((id) => id !== "crow"), ...thingWords.map(([id]) => id)];

export const pictureFile = (id: string): string => fileNames[id] ?? id;
export const isLiving = (id: string): boolean => livingIds.has(id);

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const irregular: Record<string, string> = { man: "(?:man|men)", woman: "(?:woman|women)" };

function word(text: string): string {
  if (irregular[text]) return irregular[text];
  if (/[^aeiou]y$/.test(text)) return `${escape(text.slice(0, -1))}(?:y|ies)`;
  return `${escape(text)}(?:s|es)?`;
}

function pattern(phrase: string): RegExp {
  const words = phrase.split(" ");
  const body = words.map((part, i) => (i === words.length - 1 ? word(part) : escape(part))).join("\\s+");
  return new RegExp(`\\b${body}\\b`, "gi");
}

function negated(text: string, at: number, first: string): boolean {
  const before = text.slice(0, at).toLowerCase().match(/[a-z]+/g) ?? [];
  const one = before.at(-1);
  const two = before.at(-2);
  if (one === "no" || one === "any" || one === "without") return true;
  if ((one === "a" || one === "an" || one === "the") && two === "without") return true;
  if (one === "a" && two === "not") return true;
  return one === "not" && first.toLowerCase() === "a";
}

type Hit = { id: string; start: number; end: number };

/** Whole words, in the order they are found, with longer phrases winning over a word inside them. */
function hits(text: string, entries: Words): Hit[] {
  const found: Hit[] = [];
  for (const [id, phrases] of entries) {
    for (const phrase of phrases) {
      const re = pattern(phrase);
      for (let match = re.exec(text); match; match = re.exec(text)) {
        if (negated(text, match.index, phrase.split(" ")[0])) continue;
        found.push({ id, start: match.index, end: match.index + match[0].length });
      }
    }
  }
  found.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
  const kept: Hit[] = [];
  for (const hit of found) {
    if (kept.some((other) => hit.start < other.end && other.start < hit.end)) continue;
    kept.push(hit);
  }
  return kept;
}

function idsInOrder(found: Hit[]): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const hit of found) {
    if (seen.has(hit.id)) continue;
    seen.add(hit.id);
    ids.push(hit.id);
  }
  return ids;
}

function says(text: string, words: readonly string[]): boolean {
  return hits(text, [["x", words]]).length > 0;
}

function read(card: PictureCard, language: string): string {
  return englishOf(card, language) ?? "";
}

/**
 * One place for the story and one scene for each card, picked from the words on those cards.
 * Only the cards it is given are read, so nothing after the stop point can show through.
 */
export function picturesFor(cards: readonly PictureCard[], language: string): { place: PlaceName; scenes: Scene[] } {
  const texts = cards.map((card) => read(card, language));
  const counts = new Map<string, number>();
  for (const text of texts) {
    for (const hit of hits(text, placeWords)) counts.set(hit.id, (counts.get(hit.id) ?? 0) + 1);
  }
  let place: PlaceName = "hills";
  let most = 0;
  for (const [name] of placeWords) {
    const count = counts.get(name) ?? 0;
    if (count > most) {
      most = count;
      place = name;
    }
  }
  const hidden = hiddenOnPlace[place] ?? [];

  let lastLiving = "";
  const scenes = texts.map((text): Scene => {
    const livingNamed = idsInOrder(hits(text, livingWords));
    const things = idsInOrder(hits(text, thingWords));
    if (livingNamed.length) lastLiving = livingNamed[livingNamed.length - 1];
    const living = livingNamed.length ? livingNamed : lastLiving ? [lastLiving] : [];
    const strong = things.filter((id) => !weak.has(id));
    const light = things.filter((id) => weak.has(id));
    const shown = [...living, ...strong, ...light].slice(0, 2);

    if (shown.includes("crow")) {
      const container = says(text, ["pot", "pitcher", "jug", "jar"]);
      const water = says(text, ["water"]);
      const low = says(text, ["thirsty", "hot", "summer", "tired", "sad"]);
      const crow = container ? (water ? 3 : 2) : low ? 0 : 1;
      return { crow };
    }
    return { shows: shown.filter((id) => !hidden.includes(id)) };
  });

  return { place, scenes };
}
