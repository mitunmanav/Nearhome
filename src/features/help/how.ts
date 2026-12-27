import type { Part } from "./text";

export type Step = Part & {
  who: string;
  /** Happens in the evening, and stands on the dark. */
  night?: boolean;
  /** The line from this step to the next. The gap is the ending, and the call closes it. */
  line?: "gap" | "closing" | "none";
};

/** The part that sits above the steps on /how-it-works. */
export const tryParts: Part[] = [
  {
    id: "try",
    title: "Try it without an account",
    blocks: [
      "Walk through a story of a made-up family: bedtime, cards, the call, the drawing and the book. Nothing is sent, and nobody is rung.",
      "You can also call between two phones of your own. Open the page on one, scan the code with the other, and talk. No account is needed, and nothing is recorded.",
      "Or cook from one of six sample recipes, or take a photo of a handwritten one. Your photo goes to Sarvam, and Nearhome does not store it.",
      "Or tell the start of your own story, for up to 28 seconds, and see it as cards. The recording goes to Sarvam, and Nearhome does not store it. There is room for a few visitors each day.",
      {
        links: [
          { label: "See a sample story", href: "/demo" },
          { label: "Try it with your voice", href: "/demo/try" },
          { label: "Make a real call", href: "/demo/ring" },
          { label: "Try a recipe on paper", href: "/demo/recipe" },
        ],
      },
    ],
  },
];

/** The sample story as pictures, in the same order as `steps` in src/features/sample/sample.ts. */
export const storySteps: { text: string; link: string }[] = [
  { text: "Nani tells a story in Hindi. The room goes dark, and it stops just before the ending.", link: "Hear it" },
  { text: "In the morning Meera reads it in Hindi and English, and learns three words.", link: "Read the cards" },
  { text: "“And then?” Only Nani knows, so Meera calls.", link: "Get ready to call" },
  { text: "Now Meera knows, and draws what happened.", link: "Draw" },
  { text: "The story and the drawing stay together.", link: "Open the book" },
];

export const steps: Step[] = [
  {
    id: "account",
    title: "Make an account",
    who: "Parent",
    blocks: ["Use your email and a password. We send you a mail with a button that confirms the address. You are the only one who needs an account.", { links: [{ label: "Start your family", href: "/start" }] }],
  },
  {
    id: "family",
    title: "Set up the family",
    who: "Parent",
    blocks: [
      "Enter three first names: yours, your child's and the grandparent's. Add what your child calls them, such as Nani or Dada, and the language they tell stories in.",
      "You can also say the names aloud. More children and grandparents can come later, up to 8 people in all.",
    ],
  },
  {
    id: "link",
    title: "Send the link on WhatsApp",
    who: "Parent",
    blocks: [
      "Tap “Send Nani a link”, then “Send on WhatsApp”. You can copy the link too. It opens on one phone only and waits 7 days, so send it to nobody else.",
      "Your child can use the story room on your phone. For a phone or tablet of their own, make them a link as well.",
    ],
  },
  {
    id: "record",
    title: "Tell a story, and stop before the ending",
    who: "Grandparent",
    blocks: [
      "Open the link and tap yes. Then tap the big button and tell the story the way you always do, for up to 10 minutes. Stop when you reach the exciting part.",
      "Listen to it, tell it again if you like, then send it.",
      "Is the grandparent beside you, or do they send voice notes? A parent can record on their own phone, or use a voice note that is saved there.",
    ],
  },
  {
    id: "check",
    title: "Listen, check and say yes",
    who: "Parent",
    blocks: [
      "Hear the story before your child does. If the ending slipped out, move the place where bedtime stops.",
      "A computer writes the story down as cards, with English and 3 words to learn. It makes mistakes, so read the title and the cards, and correct them. It may also warn you about the ending or about a story that may not suit a young child. That is only a guess.",
      "Then say yes, and keep the page open while your child's copy is made. Until then your child sees nothing of the story.",
    ],
  },
  {
    id: "bedtime",
    title: "Bedtime",
    who: "Child",
    night: true,
    blocks: [
      "Open the story and tap “Listen at bedtime”. The screen gets darker while the grandparent's voice plays. It stops by itself, just before the ending.",
      "In the morning there are story cards to swipe and words to say aloud.",
    ],
  },
  {
    id: "and-then",
    title: "“And then?”",
    who: "Child",
    night: true,
    line: "gap",
    blocks: [
      "Only the grandparent knows the ending. Tap “Ask Nani”, and the question waits on Nani's screen.",
      "A closed page can't ring. So there is a button to tell Nani on WhatsApp too.",
      "If a parent agreed, a child can also ask in their own voice.",
    ],
  },
  {
    id: "call",
    title: "The call",
    who: "Child and grandparent",
    night: true,
    line: "closing",
    blocks: [
      "Tap “Call Nani”. Nani opens Nearhome and answers, and tells the ending. It is voice only, and nothing is recorded.",
      "Calls here are new and have not been tried between two real phones yet. If one doesn't connect, make a normal phone call. The ending is just as good there.",
    ],
  },
  {
    id: "drawing",
    title: "Draw the ending",
    who: "Child",
    blocks: ["Draw it on the screen with a finger, or take a photo of a drawing on paper. When it is saved, the line that was open since bedtime closes."],
  },
  {
    id: "book",
    title: "Keep it in the family book",
    who: "Everyone",
    line: "none",
    blocks: ["Approved stories and their drawings stay together in the family book. Everyone in the family can open it, on their own phone. The book never plays the ending."],
  },
];

export const moreParts: Part[] = [
  {
    id: "recipes",
    title: "Recipes on paper",
    blocks: [
      "A grandparent or a parent takes a photo of one handwritten page. A computer reads it and makes cards for cooking.",
      "What was hard to read becomes a question for you. Compare every amount with the paper, then say yes. After that the family can cook from it, one large card at a time, with the photo beside it.",
      "This is new, and has not been tried with real handwriting yet.",
    ],
  },
];
