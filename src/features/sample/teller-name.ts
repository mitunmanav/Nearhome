import { z } from "zod";

/** The teller's name as it may go to Sarvam's helper: one line, at most 40 letters, and nothing that isn't part of a name. */
export const tellerName = z
  .string()
  .refine((name) => [...name].length <= 40 && /\p{L}/u.test(name) && /^[\p{L}\p{M}\p{Pd} .'‘’]+$/u.test(name));

/** The name a visitor typed, or nothing if it holds more than a name. Then the helper uses no name at all. */
export const nameToSend = (typed: string): string | undefined => tellerName.safeParse(typed.trim()).data;

type Kin = {
  /** Spellings of one word for a grandparent. After a `*` the word may have an ending. */
  says: string[];
  /** Spellings that also mean something else, so they only help to understand the visitor's name. */
  also?: string[];
  /** Languages in which the same word is ordinary: નાની is also "small", দাদা is also "elder brother". */
  notIn?: string[];
};

/** Common words for a grandparent in the languages we offer. Short on purpose: it catches the usual mix-ups. */
const kin: Kin[] = [
  { says: ["grandmother"] },
  { says: ["grandma", "grandmom", "grandmum"] },
  { says: ["granny", "gran"] },
  { says: ["grandfather"] },
  { says: ["grandpa", "gramps"] },
  { says: ["granddad", "grandad"] },
  { says: ["nani", "naani", "नानी*", "নানি*", "নানী*", "નાની*", "ਨਾਨੀ*", "نانی"], notIn: ["gu-IN"] },
  { says: ["nana", "naana", "नाना", "नानाजी", "নানা", "નાના", "ਨਾਨਾ*", "نانا"], notIn: ["gu-IN", "bn-IN", "as-IN"] },
  { says: ["dadi", "daadi", "दादी*", "দাদি*", "দাদী*", "દાદી*", "ਦਾਦੀ*", "دادی"] },
  { says: ["dada", "daada", "दादा*", "দাদা*", "દાદા*", "ਦਾਦਾ*", "دادا"], notIn: ["bn-IN", "as-IN", "mr-IN"] },
  { says: ["dadu", "daadu", "दादू*", "দাদু*", "દાદુ*", "ਦਾਦੂ*", "دادو"] },
  { says: ["thakuma", "thakurma", "ঠাকুমা*", "ঠাকুরমা*"] },
  { says: ["thamma", "ঠাম্মা*"] },
  { says: ["thakurda", "ঠাকুরদা*", "ঠাকুর্দা*"] },
  { says: ["dida", "দিদা*"] },
  { says: ["didima", "দিদিমা*"] },
  { says: ["aaji", "आजी"], also: ["aji"] },
  { says: ["ajoba", "aajoba", "आजोबा*"] },
  { says: ["ajji", "ಅಜ್ಜಿ*"] },
  { says: ["ajja", "ಅಜ್ಜ*"] },
  { says: ["paati", "paatti", "பாட்டி*"], also: ["patti", "pati"] },
  { says: ["thatha", "thaatha", "tatha", "taatha", "thathayya", "தாத்தா*", "తాత", "తాతా", "తాతయ్య*", "తాతగారు*", "ತಾತ", "ತಾತಾ"], also: ["tata"] },
  { says: ["ammamma", "அம்மம்மா*", "అమ్మమ్మ*", "ಅಮ್ಮಮ್ಮ*", "അമ്മമ്മ*"] },
  { says: ["nanamma", "naanamma", "nayanamma", "నానమ్మ*", "నాయనమ్మ*"] },
  { says: ["bamma", "బామ్మ*"] },
  { says: ["muthassi", "muthashi", "muthashshi", "മുത്തശ്ശി*", "മുത്തശ്ശീ*"] },
  { says: ["muthassan", "muthashan", "muthachan", "മുത്തശ്ശ*", "മുത്തച്ഛ*"] },
  { says: ["ammumma", "ammoomma", "അമ്മൂമ്മ*"] },
  { says: ["appuppan", "appooppan", "അപ്പൂപ്പ*"] },
  { says: ["બા"], also: ["ba", "baa"] },
  { says: ["jeje", "ଜେଜେ*"] },
  { says: ["jejema", "ଜେଜେମା*"] },
  { says: ["ଆଈ"], also: ["aai"] },
  { says: ["ଅଜା*"], also: ["aja"] },
  { says: ["aita", "আইতা*"] },
  { says: ["koka", "ককা"] },
  { says: ["hajurama", "hajuraama", "हजुरआमा*"] },
  { says: ["hajurbuba", "hajurba", "हजुरबुबा*", "हजुरबा*"] },
];

const plain = (text: string) => text.normalize("NFC").replace(/[\u200c\u200d]/g, "").toLowerCase();
const wordsOf = (text: string) => plain(text).match(/[\p{L}\p{M}]+/gu) ?? [];

const spellings = kin.flatMap(({ says, also = [] }, which) => [
  ...says.map((said) => ({ which, stem: plain(said.replace("*", "")), open: said.endsWith("*"), sure: true })),
  ...also.map((said) => ({ which, stem: plain(said), open: false, sure: false })),
]);

/** The word for a grandparent that this is, or nothing. The longest spelling counts: ଜେଜେମା is not ଜେଜେ. */
function kinOf(word: string) {
  const found = spellings.filter(({ stem, open }) => word === stem || word === `${stem}ji` || (open && word.startsWith(stem)));
  return found.sort((a, b) => b.stem.length - a.stem.length)[0];
}

/** True if a text calls the teller by a common word for a grandparent that isn't in their name. */
function callsOther(text: string, name: string | undefined, language: string) {
  const theirs = new Set(wordsOf(name ?? "").map((word) => kinOf(word)?.which));
  return wordsOf(text).some((word) => {
    const said = kinOf(word);
    return said !== undefined && said.sure && !theirs.has(said.which) && !kin[said.which].notIn?.includes(language);
  });
}

/** Leaves out each question that calls the teller by another word for a grandparent than their own name. */
export const withTheirName = <Q extends { text: string; romanised: string; english: string }>(questions: Q[], name: string | undefined, language: string): Q[] =>
  questions.filter((question) => !callsOther(question.text, name, language) && !callsOther(question.romanised, name, language) && !callsOther(question.english, name, "en-IN"));

/** What the helper is told about the teller, in front of the story. */
export const aboutTeller = (name: string | undefined) =>
  name
    ? `The story was told by ${JSON.stringify(name)}. Address them by exactly this name or by none, never by another word for a relative.`
    : "The teller's name isn't known. Address them by no name and by no word for a relative.";
