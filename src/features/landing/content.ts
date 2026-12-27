/** The words of the front page, each in one place. What Sarvam does follows the table in README.md. */

export const description = ["Grandparents tell a story in their own language.", "Kids listen at bedtime, then call to hear the ending."] as const;

/** What Meera says when somebody taps her. */
export const hellos = ["I’m Meera!", "Start with Nani’s story.", "Only Nani knows the ending!"];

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

export type SarvamUse = { does: string; product: string; see: string; href: string };

const tell = { see: "Tell half a story", href: "/demo/try" };
const recipe = { see: "Cook from a recipe", href: "/demo/recipe" };
/** These three need a family of one's own. */
const family = { see: "In your own family", href: "/start" };

export const sarvamUses: SarvamUse[] = [
  { does: "Turns a story into text, with a time for each word", product: "Saaras", ...tell },
  { does: "Plans the cards and the three words, and writes the English", product: "105B", ...tell },
  { does: "Puts cards and recipes into English where 105B doesn’t", product: "Translate", ...recipe },
  { does: "Says a story’s English lines in the teller’s own voice, after a grown-up agrees", product: "Content Studio", see: "Story cards", href: "/demo/story" },
  { does: "Reads your story and suggests three questions for the call", product: "Cowork", ...tell },
  { does: "Runs the practice call with Asha, for up to two minutes", product: "Voice Agents", see: "The call", href: "/demo/call" },
  { does: "Reads a photo of a handwritten recipe", product: "Document AI", ...recipe },
  { does: "Asks “And then?” aloud in the grandparent’s language", product: "Bulbul", see: "The last story card", href: "/demo/story" },
  { does: "Warns a parent if the ending may have slipped out, or if a story may not suit a young child", product: "Prism", ...family },
  { does: "Describes a child’s drawing, so that a grandparent can hear what is in it", product: "Token Factory", ...family },
  { does: "Lets a parent say the family’s names in place of typing them", product: "Dictate", ...family },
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
