import type { Part } from "./text";

export type Group = { id: string; title: string; questions: Part[] };

export const groups: Group[] = [
  {
    id: "getting-in",
    title: "Getting in",
    questions: [
      {
        id: "need-account",
        title: "Do I need an account?",
        blocks: [
          "No. You need no email and no password. A parent opens “Start your family”, says the names and sends the grandparent a link. Grandparents and children only tap a link.",
          "A family made this way belongs to the browser it was made in. If that browser's data is cleared, or you open Nearhome in another browser, you can't come back to it. The phones that came in with a link keep working.",
          "Accounts made before December 27, 2026 can still sign in with their email and password.",
        ],
      },
      {
        id: "app-or-password",
        title: "Does the grandparent need an app or a password?",
        blocks: ["No. They tap a private link, and Nearhome opens in the phone's browser. They need internet, and must allow the microphone to record or to call."],
      },
      {
        id: "link-does-not-open",
        title: "What if the link doesn't open?",
        blocks: [
          "The page tells you what may be wrong. The link may be older than 7 days, replaced by a newer one, switched off, or already opened on another phone. Make a new one under “People and settings”.",
          "If the phone already belongs to someone else in your family, open the link on the other person's phone.",
        ],
      },
      {
        id: "new-phone",
        title: "What if someone gets a new phone, or loses one?",
        blocks: ["Make a new link and open it on the new phone. The old phone then stops working for that person. For a lost phone, tap “Sign this phone out” as well. All stories stay."],
      },
      {
        id: "more-people",
        title: "Can we add more children and grandparents?",
        blocks: ["Yes, up to 8 people in a family. A second parent can't be added yet."],
      },
      {
        id: "cost",
        title: "What does it cost?",
        blocks: [
          "Nearhome asks for no money today, and there is nowhere in it to pay. You only use your own internet.",
          "The computer's work costs us money, so there are daily limits. A family can have 3 stories and 3 recipes turned into cards each day, and all families share one limit. What doesn't fit can go on the next day.",
        ],
      },
    ],
  },
  {
    id: "telling",
    title: "Telling a story",
    questions: [
      {
        id: "languages",
        title: "Which languages work?",
        blocks: [
          "Stories can be told in 22 Indian languages and in English. Cards add English to the grandparent's own words.",
          "The grandparent's screens are in Hindi, Tamil, Bengali or English. For other languages they show English. We still want native speakers to check these words. The screens for parents and children are in English.",
          "The spoken “And then?” works in Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia and English. In other languages the grandparent reads the question.",
        ],
      },
      {
        id: "internet-drops",
        title: "What if the internet drops?",
        blocks: [
          "A recording is kept on the phone until it has arrived. If you tapped to send it, it goes by itself once the internet is back and the page is open. Drawings and recipe photos work the same way.",
          "Don't use a private window for this. It may keep nothing.",
        ],
      },
      {
        id: "how-long",
        title: "How long can a story be?",
        blocks: ["Up to 10 minutes. The recording then stops by itself."],
      },
      {
        id: "wrong-words",
        title: "What if the computer writes something wrong?",
        blocks: ["That happens. A parent can correct every card and word. The grandparent can tap “This sounds wrong” under a card. The recording never changes."],
      },
      {
        id: "no-cards",
        title: "What if there are no cards?",
        blocks: ["The recording is safe. The page says why the cards are missing and lets you try again. You can also mark where bedtime stops and use the story by voice alone."],
      },
    ],
  },
  {
    id: "ending",
    title: "The ending and the call",
    questions: [
      {
        id: "hear-ending-by-mistake",
        title: "Can the child hear the ending by mistake?",
        blocks: [
          "On the child's own phone, the part after the stop is not there. They get a separate copy that ends before it.",
          "It can still slip out if the ending is told before the stop and nobody notices. So listen to the whole story before you say yes. And on a parent's phone the full recording can be opened.",
        ],
      },
      {
        id: "grandparent-calls",
        title: "Can the grandparent call the child?",
        blocks: [
          "Yes. On a smartphone they tap “Call” on their own Nearhome page, under the button for telling a story. The child's phone must have the story room open at that moment, because a closed page can't ring. The call screen offers a WhatsApp message for that.",
          "From any phone, also a button phone, they ring the family's normal number, as always. Nearhome isn't needed for that.",
        ],
      },
      {
        id: "call-did-not-connect",
        title: "Why didn't a call connect?",
        blocks: [
          "Both sides need Nearhome open, whoever calls. A closed page can't ring, so send the WhatsApp message and stay on the call screen. Also check the internet, and that the microphone is allowed.",
          "Some phones on mobile data can't reach each other directly, and we have no helper for that yet. Calls have been tried between two browsers on a computer, not yet between two real phones. If it doesn't work, make a normal phone call.",
        ],
      },
      {
        id: "button-phone",
        title: "Can Nani use a button phone?",
        blocks: [
          "Yes, for the call. A parent adds the grandparent's number under “People and settings”. The call screen then has a button that opens the normal phone call. It costs what your phone plan says. The grandparent can also ring the family's normal number, as always.",
          "Telling a story needs a phone or computer with internet. A parent can record it for the grandparent, or add a voice note.",
          { withConnect: "Nani can also ring Asha, our computer helper, and be connected with your family's phone. A parent turns this on under “People and settings”, and your family's phone and Nani each say yes to Asha first. Sarvam records these calls, also what you say to each other. Calls inside Nearhome are not recorded." },
          { withPhone: "To try how a call feels, ring Asha from any phone. The number is on the call page of the sample story." },
        ],
      },
      {
        id: "asha",
        title: "Who is Asha?",
        onlyWithPhone: true,
        blocks: [
          "A computer helper with one of Sarvam's voices. She answers our phone number, and in the demo she practises the call with you in the browser. She says that she is a computer.",
          "On the phone you play Nani. Asha asks how the story of the thirsty crow ends, and you tell her. She never tells an ending herself, never says that she is Nani or a child, and asks for no name, code or money. Say “stop” and she ends the call.",
          { withoutConnect: "She takes part in no call of a family. She can't connect you with anybody, and Nearhome doesn't ring anybody." },
          { withConnect: "In a family whose parent turned it on, she can connect a grandparent with the family's phone. Then she leaves the call. For anybody else she connects nothing." },
          { links: [{ label: "What happens with your number and your voice", href: "/privacy#asha" }, { label: "Go to the call", href: "/demo/call" }] },
        ],
      },
      {
        id: "cannot-be-called",
        title: "What if a grandparent can't be called any more?",
        blocks: ["Under “People and settings” a parent can turn calls off for them. Then nothing asks the child to call or write. All their stories stay."],
      },
    ],
  },
  {
    id: "safe",
    title: "Voices and privacy",
    questions: [
      {
        id: "who-can-hear",
        title: "Who can hear a recording?",
        blocks: [
          "Your family. The child gets only the approved copy without the ending. The recording also goes to a company called Sarvam, which turns it into text.",
          "The privacy page says in detail who can open what.",
          { links: [{ label: "Who can see what", href: "/privacy#who-sees-what" }] },
        ],
      },
      {
        id: "voice-copied",
        title: "Is a voice ever copied?",
        blocks: [
          "A family's voices are never copied. In the demo, a grown-up can choose to hear their own story in English in a copy of their own voice, made by Sarvam, only after they agree. Nearhome keeps neither the clip nor a saved voice.",
          "“And then?” and the sample stories are spoken by Sarvam's voices.",
        ],
      },
      {
        id: "child-voice",
        title: "Is my child's voice recorded?",
        blocks: ["Only if you say yes for that child in the settings. Then they can ask “And then?” in up to 15 seconds of their own voice. It goes to no company that turns it into text. You can stop at any time, and the recordings are deleted."],
      },
      {
        id: "is-it-safe",
        title: "Has anyone checked how safe it is?",
        blocks: ["No outside expert has checked the security yet. Nearhome is an early version. We test its access rules by ourselves, and the code is public."],
      },
    ],
  },
  {
    id: "removing",
    title: "Removing things",
    questions: [
      {
        id: "remove-story",
        title: "How do I remove a story?",
        blocks: ["A parent opens the story from the family page and removes it at the bottom. A grandparent finds “Remove” beside each story they told. It goes for everyone, with its drawings, and can't be brought back."],
      },
      {
        id: "remove-family",
        title: "How do I remove the whole family?",
        blocks: [
          "The parent who set it up opens “People and settings”, taps “Delete this family” and types the family's name. Everything the family made is deleted, for everyone.",
          "The notes about what the work cost stay. They name nobody. An account made before December 27, 2026 also keeps its sign-in.",
          { links: [{ label: "What stays after deleting", href: "/privacy#what-stays" }] },
        ],
      },
      {
        id: "ask",
        title: "My question isn't here",
        blocks: ["Write to us.", { mail: true }],
      },
    ],
  },
];
