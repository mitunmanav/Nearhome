import type { ElderText } from "@/features/story/elder-text";

/** What the call screens say. The grandparent's words are in elder-text.ts, in their language. */
export type CallText = ElderText["call"] & {
  /** Only the child's side can hear these. */
  telling?: (who: string) => string;
  later?: (who: string) => string;
  draw?: string;
  drawWhich?: string;
  dial?: (who: string) => string;
  dialInstead?: string;
  dialHow?: string;
  dialled?: (who: string) => string;
  dialledMore?: string;
  dialByHand?: (number: string) => string;
  noAnswerDial?: (who: string) => string;
};

/** For the child, or a parent on their phone. */
export const familyText: CallText = {
  call: (who) => `Call ${who}`,
  how: "Your microphone goes on when you tap. Nobody else listens, and nothing is recorded.",
  calling: (who) => `${who} is calling`,
  waits: (who) => `${who} is waiting for you`,
  answer: "Answer",
  join: "Join the call",
  notNow: "Not now",
  asking: "Allow the microphone, so you can be heard.",
  ringing: (who) => `Calling ${who}`,
  ringingMore: (who) => `If ${who} isn't on Nearhome right now, send a message. Then stay here.`,
  tell: (who) => `Tell ${who} on WhatsApp`,
  noAnswer: (who) => `${who} hasn't answered yet. That's all right. Send a message, or ask a grown-up to make a normal phone call. You can keep waiting here.`,
  telling: (who) => `${who} is telling a story right now. Wait a little, and the call will show up.`,
  connecting: "Connecting",
  again: "Connecting again",
  mute: "Turn my microphone off",
  unmute: "Turn my microphone on",
  muted: "They can't hear you now.",
  hangUp: "End the call",
  hear: "Tap to hear",
  busy: (who) => `${who} is on another call. Try again in a little while.`,
  later: (who) => `${who} can't talk right now. Try again later.`,
  gone: (who) => `${who} isn't on the line any more.`,
  lost: "The call was cut off. Check the internet, then call again. A normal phone call works too.",
  tired: (who) => `${who} didn't come to the phone this time. Try again later.`,
  noLine: "The call line isn't open. Check the internet. It tries again by itself.",
  noMic: "The microphone is off. Tap the icon beside the web address, allow the microphone, then try again.",
  over: (who) => `That was a good talk with ${who}`,
  overMore: "If you heard the ending, it's yours now.",
  draw: "Draw the ending",
  drawWhich: "Which ending did you hear? Draw it.",
  dial: (who) => `Call ${who}'s phone`,
  dialInstead: "Normal phone call",
  dialHow: "This is a normal phone call. It can cost money, so ask a grown-up first.",
  dialled: (who) => `Talk to ${who} on the phone`,
  dialledMore: "Heard the ending? Come back here and draw it.",
  dialByHand: (number) => `If no call started, dial ${number}.`,
  noAnswerDial: (who) => `${who} hasn't answered yet. That's all right. Send a message, or make a normal phone call. You can keep waiting here.`,
  back: "Back",
};
