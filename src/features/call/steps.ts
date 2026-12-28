import type { Body, Message, Side } from "./message";

/**
 * The steps of a call as one pure function: state and event in, next state and messages out.
 * It touches no microphone, no network and no clock, so every order of events can be tested.
 */

export type Stage =
  | "idle"
  /** The phone asks whether it may use the microphone. */
  | "asking"
  | "ringing"
  | "answering"
  | "connecting"
  | "talking"
  /** The connection dropped and is being started again. */
  | "again"
  | "over";

export type End =
  /** They talked, and one of them hung up. */
  | "done"
  | "busy"
  | "later"
  /** The other side left before the call began. */
  | "gone"
  | "lost"
  | "tired";

export type State = {
  side: Side;
  stage: Stage;
  /** When this stage began. */
  since: number;
  call: string | null;
  /** The other phone. */
  peer: string | null;
  /** The member on the other phone, once known. */
  who: string | null;
  /** True for the side that picked up. */
  answers: boolean;
  /** A ring from the other side that can still be answered. */
  incoming: { call: string; from: string; who: string; first: number; last: number } | null;
  /** The call that this phone said "not now" to. */
  declined: string | null;
  end: End | null;
  blocked: boolean;
  muted: boolean;
  /** The microphone records a story. */
  recording: boolean;
  /** The line to the family's other phones. Not needed any more once two phones talk. */
  lineUp: boolean;
  busyAt: number | null;
  tellingAt: number | null;
  talkingSince: number | null;
  /** How often this side started the connection. Only the family side does that. */
  starts: number;
  restarted: boolean;
  /** When something was last said again. */
  saidAt: number;
};

type Happening =
  | { type: "call"; call: string }
  | { type: "answer" }
  | { type: "decline" }
  | { type: "mic"; ok: boolean }
  | { type: "heard"; message: Message }
  | { type: "linkUp" }
  /** `failed` means that it won't come back by itself. */
  | { type: "linkDown"; failed: boolean }
  | { type: "mute"; on: boolean }
  | { type: "recording"; on: boolean }
  | { type: "line"; up: boolean }
  | { type: "hangUp" }
  | { type: "close" }
  | { type: "tick" };

export type Event = Happening & { now: number };

export const noAnswerMs = 45_000;
const repeatMs = 2_500;
/** A ring that isn't repeated for this long has stopped. */
const staleMs = 8_000;
const waitAtMostMs = 10 * 60_000;
const pickUpMs = 20_000;
const connectMs = 30_000;
/** Short gaps heal by themselves. */
const graceMs = 3_000;

export function start(side: Side, now: number): State {
  return {
    side,
    stage: "idle",
    since: now,
    call: null,
    peer: null,
    who: null,
    answers: false,
    incoming: null,
    declined: null,
    end: null,
    blocked: false,
    muted: false,
    recording: false,
    lineUp: false,
    busyAt: null,
    tellingAt: null,
    talkingSince: null,
    starts: 0,
    restarted: false,
    saidAt: 0,
  };
}

/** From the first tap to the last: the screen stays on, and the call screen shows. */
export const inCall = (state: State) => state.stage !== "idle" && state.stage !== "over";
/** Two phones that belong together. */
export const paired = (state: State) => state.stage === "connecting" || state.stage === "talking" || state.stage === "again";

/** `only` is true where no other phone of this side can answer, as in the demo. */
export type Me = { phone: string; who: string; only?: boolean };

type Next = { state: State; say: Body[] };
type Change = Partial<State>;

export function step(state: State, event: Event, me: Me): Next {
  const { now } = event;
  const keep: Next = { state, say: [] };
  const set = (change: Change, ...say: Body[]): Next => ({ state: { ...state, ...change }, say });
  const go = (stage: Stage, change: Change = {}, ...say: Body[]): Next => set({ stage, since: now, saidAt: now, ...change }, ...say);
  const finish = (end: End, ...say: Body[]) => go("over", { end, call: null, peer: null, muted: false }, ...say);
  /** Someone who was talking had a call. Someone who never got through only missed one. */
  const close = (otherwise: End, ...say: Body[]) => finish(state.talkingSince === null ? otherwise : "done", ...say);

  const { call, peer } = state;
  const fresh: Change = { end: null, blocked: false, muted: false, who: null, talkingSince: null, busyAt: null, tellingAt: null, starts: 0, restarted: false };
  const ring = (): Body[] => (call ? [{ kind: "ring", side: state.side, call, who: me.who }] : []);
  const answer = (): Body[] => (call && peer ? [{ kind: "answer", to: peer, call, who: me.who }] : []);
  const bye = (): Body[] => (call ? [{ kind: "bye", call }] : []);
  const startAgain = (): Change => (state.side === "family" && !state.restarted ? { starts: state.starts + 1, restarted: true } : {});

  switch (event.type) {
    case "call":
      return inCall(state) || state.recording ? keep : go("asking", { ...fresh, call: event.call, peer: null, answers: false });

    case "answer": {
      const { incoming } = state;
      if (!incoming || inCall(state) || state.recording) return keep;
      return go("asking", { ...fresh, call: incoming.call, peer: incoming.from, who: incoming.who, answers: true, incoming: null });
    }

    case "decline": {
      const { incoming } = state;
      if (!incoming) return keep;
      // The grandparent speaks for the line. One of several phones in the family doesn't: another may still answer.
      const say: Body[] = state.side === "elder" || me.only ? [{ kind: "later", to: incoming.from, call: incoming.call }] : [];
      return set({ declined: incoming.call, incoming: null }, ...say);
    }

    case "mic":
      if (state.stage !== "asking") return keep;
      if (!event.ok) return go("idle", { blocked: true, call: null, peer: null });
      return state.answers ? go("answering", {}, ...answer()) : go("ringing", {}, ...ring());

    case "mute":
      return set({ muted: event.on });

    case "recording":
      // Recording works, so the microphone isn't blocked any more.
      return set(event.on ? { recording: true, incoming: null, blocked: false } : { recording: false });

    case "line": {
      const next = set({ lineUp: event.up });
      if (event.up && !state.lineUp) next.say = state.stage === "ringing" ? ring() : [{ kind: "hello", side: state.side }];
      return next;
    }

    case "hangUp":
      if (!inCall(state)) return keep;
      if (state.talkingSince === null) return go("idle", { call: null, peer: null, muted: false }, ...bye());
      return finish("done", ...bye());

    case "close":
      return state.stage === "over" ? go("idle", { end: null, who: null }) : set({ blocked: false });

    case "linkUp":
      if (state.stage !== "connecting" && state.stage !== "again") return keep;
      return go("talking", { talkingSince: state.talkingSince ?? now, restarted: false });

    case "linkDown":
      if (state.stage === "talking") return go("again", event.failed ? startAgain() : {}, ...(state.side === "elder" ? askAgain() : []));
      if (!paired(state) || !event.failed) return keep;
      return set(startAgain(), ...(state.side === "elder" ? askAgain() : []));

    case "tick":
      return tick();

    case "heard":
      return heard(event.message);
  }

  function askAgain(): Body[] {
    return call && peer ? [{ kind: "again", to: peer, call }] : [];
  }

  function tick(): Next {
    const old = (at: number | null, ms: number) => at !== null && now - at > ms;
    const change: Change = {};
    if (state.incoming && old(state.incoming.last, staleMs)) change.incoming = null;
    if (old(state.busyAt, staleMs)) change.busyAt = null;
    if (old(state.tellingAt, staleMs)) change.tellingAt = null;

    const lasted = now - state.since;
    const repeat = now - state.saidAt >= repeatMs;
    const say = (...bodies: Body[]) => set({ ...change, saidAt: now }, ...bodies);

    switch (state.stage) {
      case "idle":
        // Ask again, to see when the line is free.
        if (state.busyAt !== null && repeat) return say({ kind: "hello", side: state.side });
        break;
      case "ringing":
        if (lasted > waitAtMostMs) return finish("tired", ...bye());
        if (repeat) return say(...ring());
        break;
      case "answering":
        if (lasted > pickUpMs) return finish("gone", ...bye());
        if (repeat) return say(...answer());
        break;
      case "connecting":
        if (lasted > connectMs) return finish("lost", ...bye());
        break;
      case "again":
        if (lasted > connectMs) return finish("lost", ...bye());
        if (state.side === "family" && !state.restarted && lasted > graceMs) return set({ ...change, ...startAgain() });
        if (state.side === "elder" && repeat) return say(...askAgain());
        break;
    }
    return Object.keys(change).length ? set(change) : keep;
  }

  function heard(message: Message): Next {
    const { from } = message;
    if (from === me.phone) return keep;
    const busy = (): Next => set({}, { kind: "busy", to: from });

    if ("to" in message && message.to !== me.phone) {
      // Another phone on this side was quicker.
      if (message.kind !== "accept") return keep;
      if (state.incoming?.call === message.call) return set({ incoming: null });
      const mine = call === message.call && state.answers && (state.stage === "asking" || state.stage === "answering");
      return mine ? finish("busy") : keep;
    }

    const ours = "call" in message && message.call === call && from === peer;
    switch (message.kind) {
      case "hello":
        if (paired(state) || state.stage === "answering") return busy();
        return state.stage === "ringing" && message.side !== state.side ? set({}, ...ring()) : keep;

      case "ring": {
        if (paired(state) || state.stage === "answering") return message.call === call ? keep : busy();
        if (message.side === state.side) return keep;
        if (state.recording) return set({}, { kind: "telling", to: from, call: message.call });
        if (state.stage === "ringing") {
          // Both call at the same moment, so both want to talk. The family's call counts.
          if (state.side === "family") return keep;
          const taken = { call: message.call, peer: from, who: message.who, answers: true, incoming: null };
          return go("answering", taken, ...bye(), { kind: "answer", to: from, call: message.call, who: me.who });
        }
        if (message.call === state.declined || state.stage === "asking") return keep;
        const known = state.incoming;
        if (known && known.call !== message.call && now - known.last <= staleMs) return keep;
        const first = known?.call === message.call ? known.first : now;
        return set({ incoming: { call: message.call, from, who: message.who, first, last: now } });
      }

      case "answer":
        if (message.call !== call || state.answers) return keep;
        if (state.stage === "ringing") return go("connecting", { peer: from, who: message.who }, { kind: "accept", to: from, call });
        // Our "accept" got lost, or this is a second phone that also answered.
        return paired(state) ? (from === peer ? set({}, { kind: "accept", to: from, call }) : busy()) : keep;

      case "accept":
      case "offer":
        return ours && state.stage === "answering" ? go("connecting") : keep;

      case "busy":
        if (state.stage === "ringing") return finish("busy", ...bye());
        if (state.stage === "answering" && from === peer) return finish("busy");
        return state.stage === "idle" ? set({ busyAt: now }) : keep;

      case "telling":
        return state.stage === "ringing" && message.call === call ? set({ tellingAt: now }) : keep;

      case "later":
        return state.stage === "ringing" && message.call === call ? finish("later") : keep;

      case "again":
        if (!ours || !paired(state)) return keep;
        return state.stage === "talking" ? go("again", startAgain()) : set(startAgain());

      case "bye":
        if (ours && inCall(state)) return close("gone");
        return state.incoming?.call === message.call && state.incoming.from === from ? set({ incoming: null }) : keep;

      case "reply":
      case "path":
        return keep;
    }
  }
}
