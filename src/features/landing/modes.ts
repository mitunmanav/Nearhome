export type WorldId = "bedtime" | "grown-ups" | "at-home";

export const WORLD_IDS: WorldId[] = ["bedtime", "grown-ups", "at-home"];

export const isWorldId = (value: string): value is WorldId => (WORLD_IDS as string[]).includes(value);

/** What Meera says before the art is tapped, in the same order as WORLD_IDS. */
export const SPEECH = ["Hi, I’m Meera!", "Ready for a call?", "What made you smile?"];

export const LISTENER_TIPS: Record<WorldId, string[]> = {
  bedtime: ["I’m Meera!", "Try the sample story.", "Only Nani knows the ending!"],
  "grown-ups": ["Call when you’re free.", "I’ll call you back!"],
  "at-home": ["My turn next!", "You take the first turn!"],
};

export const LISTENER_LABELS: Record<WorldId, string> = {
  bedtime: "Say hello to Meera",
  "grown-ups": "Say hello to Priya",
  "at-home": "Say hello to Meera",
};

/** The four topics, and the three questions each one can ask (never the topic name itself). */
export const PROMPTS: { topic: string; questions: [string, string, string] }[] = [
  { topic: "Today", questions: ["What made you laugh today?", "What small thing made today better?", "Who did something kind for you today?"] },
  { topic: "Growing up", questions: ["What was your favourite game as a child?", "Where did you go after school?", "What did you save your pocket money for?"] },
  { topic: "Family", questions: ["Which family meal would you love to eat again?", "Which family story do you always love hearing?", "What is one tradition we should keep?"] },
  {
    topic: "Imagine",
    questions: [
      "If we could go anywhere together, where would we go?",
      "If our family had a secret hideout, what would it look like?",
      "If you could visit one day from the past, which day would it be?",
    ],
  },
];

/** The next question for the same topic: 1 → 2 → 3 → 1. */
export const nextQuestion = (question: number) => (question % 3) + 1;

export type Role = { label: string; href: string; face: string };

/** Roles lead to real screens a visitor can open: Grandma's try room, the sample bedtime and family setup. */
export const ROLES: Role[] = [
  { label: "Grandma", href: "/demo/try", face: "" },
  { label: "Child", href: "/demo/bedtime", face: "f1" },
  { label: "Parent", href: "/demo/grown-ups", face: "f2" },
];

/** `sample`: a tap opens the next sample story this browser hasn't heard. */
export type Action = { label: string; href: string; icon?: "arrow" | "play"; primary?: boolean; sample?: boolean };
export type Step = { href: string; object: 1 | 2 | 3 | 4; title: string; text: string; action: string };

export type World = {
  id: WorldId;
  nav: string;
  /** First line of the heading, before the underlined part. */
  lead: string;
  /** The underlined part of the heading. */
  em: string;
  desc: [string, string];
  actions: Action[];
  steps: Step[];
  faq: [string, string][];
};

export const WORLDS: Record<WorldId, World> = {
  bedtime: {
    id: "bedtime",
    nav: "Bedtime",
    lead: "Stories that stop<br>before ",
    em: "the ending.",
    desc: ["Grandparents tell a story in their own language.", "Kids listen at bedtime, then call to hear the ending."],
    actions: [
      { label: "Try it now", href: "/demo/try", icon: "arrow", primary: true },
      { label: "Hear a sample", href: "/demo/bedtime", icon: "play", sample: true },
    ],
    steps: [
      { href: "/demo/try", object: 1, title: "Record a story", text: "Nani tells a story in Hindi and stops just before the ending.", action: "Try recording" },
      { href: "/demo/bedtime", object: 2, title: "Listen at bedtime", text: "Meera listens, reads along in English and learns three words.", action: "Play the story" },
      { href: "/demo/call", object: 3, title: "Call for the ending", text: "“And then?” Meera calls Nani to hear the rest in her own voice.", action: "Try a call" },
      { href: "/demo/draw", object: 4, title: "Draw it together", text: "Meera draws what happened and saves it in the family book.", action: "Start drawing" },
    ],
    faq: [
      [
        "Why stop before the ending?",
        "A little suspense gives children a question to ask. The ending belongs to the storyteller and the child who calls to hear it.",
      ],
      [
        "What if my child speaks a different language?",
        "Try the sample in Hindi with English on every card, and three words to hear on their own. For your own stories, a parent can correct the written cards and English while reviewing the recording.",
      ],
      [
        "Does Nani need an account?",
        "No. A parent sets up the family and sends Nani a private link on WhatsApp. Nani opens it in her phone's browser and tells the story. A parent listens and says yes before bedtime.",
      ],
      [
        "Does the sample call reach anyone?",
        "No. The sample family is made up and the call is only a practice. To call for real, open Nearhome on both phones, or use your usual phone app and come back to draw the ending.",
      ],
      [
        "Where does my family book live?",
        "In your family's Nearhome space, for your family only. Approved stories and their drawings wait there on every phone in the family. A parent can remove a story, and it goes for everyone.",
      ],
    ],
  },
  "grown-ups": {
    id: "grown-ups",
    nav: "Grown-ups",
    lead: "A little note.<br>",
    em: "A longer call.",
    desc: ["Leave a 20-second voice note for a grown-up.", "Save the best part for a call when you’re both free."],
    actions: [
      { label: "Open notes", href: "/demo/grown-ups", icon: "play", primary: true },
      { label: "Try your own voice", href: "/demo/try" },
    ],
    steps: [
      { href: "/demo/grown-ups", object: 1, title: "Leave a note", text: "Share a little family news. Stop just before the surprise.", action: "Hear a sample note" },
      { href: "/demo/grown-ups", object: 2, title: "Listen on the go", text: "Play a message meant for grown-ups. It stays out of the family book.", action: "Open notes" },
      { href: "/demo/grown-ups", object: 3, title: "Make time to talk", text: "Call now on Nearhome, or plan a time that works for your storyteller.", action: "Plan a call" },
    ],
    faq: [
      [
        "Where do the notes go?",
        "Notes have their own place for grown-ups. They stay out of the bedtime player and the family book.",
      ],
      [
        "What if we live in different time zones?",
        "When you pick a time to call, Nearhome shows it in your time and in your storyteller's. Save the plan, or copy the details into a message.",
      ],
      [
        "Does the app place a call?",
        "Nearhome can make a voice call when both phones have it open. Calls are new and have not been tried between two real phones yet, so if one doesn’t connect, use your usual phone app.",
      ],
    ],
  },
  "at-home": {
    id: "at-home",
    nav: "At home",
    lead: "Phones down.<br>",
    em: "Time to talk.",
    desc: ["Gather around one phone. Read one question", "aloud, then put the screen away and listen."],
    actions: [],
    steps: [],
    faq: [
      ["Can a grandparent join from far away?", "Call them in your usual app, turn on speakerphone, then read the question together."],
      ["Is anything recorded?", "No. This preview never turns on the microphone, asks for a name or stores the conversation."],
      ["How does “phones down” work?", "One person reads the question. Tap Phones down to dim the screen, then take turns around the table. There’s no timer."],
    ],
  },
};

/** The at-home preview's guide beside each step. */
export type DialogPage = "ask" | "quiet" | "finish";
export const GUIDE_LABEL = "Family tip · At home · Preview";
export const DIALOG_TIPS: Record<DialogPage, string> = {
  ask: "If someone is joining from far away, put them on speaker before you read the question.",
  quiet: "Take your time. Nothing is being recorded.",
  finish: "Use Done or Close to go back to the family modes. Nothing was recorded or saved.",
};

/** Footer links, all real screens. */
export const FOOTER_LINKS = [
  { label: "Sample family", href: "/demo" },
  { label: "Start your family", href: "/start" },
  { label: "How it works", href: "/how-it-works" },
  { label: "FAQ", href: "/faq" },
  { label: "Family book", href: "/book" },
  { label: "Add a recipe", href: "/recipes/new" },
  { label: "Privacy", href: "/privacy" },
];


/** Each mode's words the first-paint script needs if the address already names a mode. */
const firstWorlds = JSON.stringify(
  Object.fromEntries(WORLD_IDS.map((id) => [id, { nav: WORLDS[id].nav, label: LISTENER_LABELS[id], speech: SPEECH[WORLD_IDS.indexOf(id)] }])),
);

/**
 * Runs while the page is still parsing, before the hero and the rest are painted: an address like
 * /#grown-ups sets the mode, the active tab and the art before hydration. The app then starts in
 * the same mode, so React finds the page already right. Bedtime needs no change.
 */
export const worldScript = `(function(){var w=location.hash.slice(1);if(w!=="grown-ups"&&w!=="at-home")return;var r=document.querySelector(".nh");if(!r)return;var c=${firstWorlds}[w];r.dataset.world=w;var a=r.querySelectorAll("#nav a");for(var i=0;i<a.length;i++){if(a[i].getAttribute("href")==="#"+w)a[i].setAttribute("aria-current","page");else a[i].removeAttribute("aria-current")}var h=r.querySelector(".hero");if(h)h.setAttribute("aria-label",c.nav+" mode");var l=r.querySelector(".listener");if(l)l.setAttribute("aria-label",c.label);var s=r.querySelector(".speech");if(s)s.textContent=c.speech})()`;
