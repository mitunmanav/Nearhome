/** The words of the front page, each in one place. What Sarvam does follows the table in README.md. */

export const description = ["Grandparents tell a story in their own language.", "Kids listen at bedtime, then call to hear the ending."] as const;

/** The film of 64 seconds. The README links the same one. */
export const filmAddress = "https://youtu.be/4_PXJtQpShk";

/** What Meera says when somebody taps her. */
export const hellos = ["I’m Meera!", "Start with a story.", "Only Nani knows the ending!"];

/** One sentence for each step of the walk, in the order of `steps` in src/features/sample/sample.ts. */
export const stepTexts = [
  "The room goes dark, Nani tells a story, and it stops just before the ending.",
  "In the morning Meera reads it again, in English and in Hindi, and learns 3 words.",
  "“And then?” Only Nani knows, so Meera calls.",
  "After the call, the child draws how it ended, and you can draw too.",
  "Stories and drawings stay together, for the family only.",
];

export type Try = { title: string; text: string; href: string; object: "microphone" | "phone" | "food" };

/** What a visitor can do for real. */
export const tries: Try[] = [
  { title: "Tell half a story", text: "Up to 28 seconds, in your own language. It becomes story cards.", href: "/demo/try", object: "microphone" },
  { title: "Call a second phone", text: "A real call between two phones. Nothing is recorded.", href: "/demo/ring", object: "phone" },
  { title: "Cook from a recipe", text: "Open one of six samples, or take a photo of your own page.", href: "/demo/recipe", object: "food" },
];

export type SarvamUse = { product: string; does: string; see: string; href: string };

const tell = { see: "Tell half a story", href: "/demo/try" };
const recipe = { see: "Cook from a recipe", href: "/demo/recipe" };
/** These three need a family of one's own. */
const family = { see: "Start your family", href: "/start" };

/** One row for each product, in the order a story meets them. One short line, so that a row is one line on a laptop. */
export const sarvamUses: { group: string; uses: SarvamUse[] }[] = [
  {
    group: "In the demo",
    uses: [
      { product: "Saaras", does: "Writes down the story, with a time for each word", ...tell },
      { product: "105B", does: "Plans the cards and 3 words, and writes the English", ...tell },
      { product: "Translate", does: "Steps in where 105B gives no English", ...recipe },
      { product: "Content Studio", does: "Says the English in the teller’s own voice", see: "Story cards", href: "/demo/story" },
      { product: "Bulbul", does: "Asks “And then?” in the grandparent’s language", see: "The last story card", href: "/demo/story" },
      { product: "Cowork", does: "Suggests three questions for the call", ...tell },
      { product: "Voice Agents", does: "Runs the practice call with Asha", see: "The call", href: "/demo/call" },
      { product: "Document AI", does: "Reads a photo of a handwritten recipe", ...recipe },
    ],
  },
  {
    group: "In your own family",
    uses: [
      { product: "Prism", does: "Warns if the ending may have slipped out", ...family },
      { product: "Token Factory", does: "Describes a drawing, so a grandparent can hear it", ...family },
      { product: "Dictate", does: "Takes the family’s names by voice", ...family },
    ],
  },
];

export const questions: { question: string; answer: string }[] = [
  {
    question: "Why does it stop before the ending?",
    answer: "So that there is a reason to call. The ending belongs to the grandparent who tells it and the child who calls to hear it. The app never tells it, and no computer does.",
  },
  {
    question: "Does Nani need an account?",
    answer: "No, and neither do you. A parent starts a family with a few first names and sends Nani a private link. She opens it in her phone’s browser and tells the story. A parent listens and says yes before bedtime.",
  },
  {
    question: "Does the sample call reach anyone?",
    answer: "No. Nani and Meera are made up. You can practise with Asha, a computer helper, or make a real call between two phones of your own.",
  },
  {
    question: "Where does the voice go?",
    answer:
      "Listening to the samples sends no voice anywhere. If you tell a story yourself, the recording goes to a company called Sarvam, which turns it into text, and the story stays in your browser. In a family of your own, Nearhome keeps the recording for that family only. What Sarvam keeps goes by its own rules.",
  },
];
