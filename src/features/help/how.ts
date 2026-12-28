import type { Part } from "./text";

export type Step = Part & {
  who: string;
  /** Happens in the evening, and stands on the dark. */
  night?: boolean;
  /** The line from this step to the next. The gap is the ending, and the call closes it. */
  line?: "gap" | "closing" | "none";
};

/** What a family does, from the first link to the family book. */
export const steps: Step[] = [
  {
    id: "family",
    title: "Set up the family",
    who: "Parent",
    blocks: [
      "Enter three first names: yours, your child's and the grandparent's. Add what your child calls them, such as Nani or Dada, and the language they tell stories in.",
      "You need no email and no password. The family belongs to this browser, so open it again in the same browser.",
      "You can also say the names aloud. More children and grandparents can come later, up to 8 people in all.",
      { links: [{ label: "Start your family", href: "/start" }] },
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
      "Tap “Call Nani”. Nani opens Nearhome and answers, and tells the ending. This call inside Nearhome is voice only, and it is not recorded.",
      "Nani can call too, from her own page, while the story room is open on the child's phone. With a button phone, a parent saves her number once, and “Call Nani” leads to a normal phone call. Or she rings the family herself, as always.",
      { withConnect: "With a button phone, Nani can also ring Asha, our computer helper, who connects her with your family's phone. A parent has to turn this on first, and Sarvam records these calls." },
      "Calls here are new. They have been tried between two browsers, not yet between two real phones. If one doesn't connect, make a normal phone call. The ending is just as good there.",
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
