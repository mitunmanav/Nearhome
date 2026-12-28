import { createLink, type Link } from "./link";
import type { Line, OpenLine } from "./line";
import type { Body, Message, Side } from "./message";
import { fetchServers, publicServers } from "./relay-list";
import { createRing, createSpeaker } from "./sound";
import { inCall, noAnswerMs, paired, start, step, type Event, type State } from "./steps";

export type RoomOptions = {
  elderId: string;
  side: Side;
  /** The member on this phone. */
  me: string;
  openLine: OpenLine;
  servers?: () => ReturnType<typeof fetchServers>;
  /** False for a screen that only shows a card: then the phone may ring. */
  silent?: boolean;
  /** True if no other phone of this side can answer. Then "not now" ends the ringing. */
  only?: boolean;
};

export type View = State & { stuck: boolean };
type Happening = Event extends infer E ? (E extends Event ? Omit<E, "now"> : never) : never;

const tickMs = 500;
const oldServersMs = 60 * 60_000;

/** Runs one call: gives every event to `step`, then does in the browser what the new state asks for. */
export function createRoom({ elderId, side, me, openLine, servers = fetchServers, silent = false, only = false }: RoomOptions) {
  // New for each open page, so two pages on one phone are two phones.
  const phone = crypto.randomUUID();
  const listeners = new Set<() => void>();
  let view: View = { ...start(side, Date.now()), stuck: false };

  let line: Line | null = null;
  let link: Link | null = null;
  let linkCall = "";
  let linkStarts = 0;
  let microphone: MediaStream | null = null;
  /** Goes up when a call ends, so that a late answer from the phone is thrown away. */
  let turn = 0;
  let ice: { at: number; list: Promise<RTCIceServer[]> } | null = null;
  let ticker: ReturnType<typeof setInterval> | undefined;
  let speaker: ReturnType<typeof createSpeaker> | null = null;
  const ring = createRing();

  const show = (next: View) => {
    if (next === view) return;
    view = next;
    listeners.forEach((listener) => listener());
  };

  const say = (body: Body) => line?.say({ from: phone, ...body });

  /** Fetched early, because a new relay password needs a moment before it works. */
  const getServers = () => {
    if (!ice || Date.now() - ice.at > oldServersMs) {
      ice = { at: Date.now(), list: servers().then((found) => found.servers).catch(() => publicServers) };
    }
    return ice.list;
  };

  function happen(event: Happening) {
    const before = view;
    const { state, say: bodies } = step(before, { ...event, now: Date.now() } as Event, { phone, who: me, only });
    if (state !== before) show({ ...state, stuck: view.stuck });
    bodies.forEach(say);
    follow();
  }

  /** Brings microphone, connection and ring in step with the state. */
  function follow() {
    if (!inCall(view)) hangUp();
    else if (paired(view)) void connect();
    microphone?.getAudioTracks().forEach((track) => (track.enabled = !view.muted));

    const { incoming } = view;
    if (!silent && incoming && !inCall(view) && Date.now() - incoming.first < noAnswerMs) ring.start();
    else ring.stop();
  }

  function hangUp() {
    if (link || microphone || speaker) turn += 1;
    link?.close();
    link = null;
    linkCall = "";
    linkStarts = 0;
    waiting = [];
    microphone?.getTracks().forEach((track) => track.stop());
    microphone = null;
    speaker?.stop();
    speaker = null;
    if (view.stuck) show({ ...view, stuck: false });
  }

  const listen = () =>
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });

  /** Runs inside the tap: phones allow the microphone and the sound only there. */
  async function pickUp(event: Happening) {
    happen(event);
    if (view.stage !== "asking") return;
    speaker ??= createSpeaker((stuck) => {
      if (stuck !== view.stuck) show({ ...view, stuck });
    });
    speaker.wake();
    void getServers();
    const mine = turn;
    let sound: MediaStream | null = null;
    try {
      sound = await listen();
    } catch {
      // Blocked, or there is no microphone. The screen says what to do.
    }
    if (mine !== turn || view.stage !== "asking") return sound?.getTracks().forEach((track) => track.stop());
    microphone = sound;
    happen({ type: "mic", ok: sound !== null });
  }

  let waiting: Message[] = [];
  async function connect() {
    const { call, peer } = view;
    if (!call || !peer) return;
    if (linkCall !== call) {
      linkCall = call;
      const mine = turn;
      const list = await getServers();
      // A long wait in another app can end the microphone. The phone already said yes, so ask again.
      if (mine === turn && microphone?.getAudioTracks()[0]?.readyState !== "live") {
        const sound = await listen().catch(() => null);
        if (mine === turn && sound) microphone = sound;
        else sound?.getTracks().forEach((track) => track.stop());
      }
      if (mine !== turn || !microphone) return;
      const pc = new RTCPeerConnection({ iceServers: list });
      const voice = microphone;
      voice.getTracks().forEach((track) => pc.addTrack(track, voice));
      link = createLink({
        pc,
        offers: side === "family",
        to: peer,
        call,
        say,
        onUp: () => happen({ type: "linkUp" }),
        onDown: (failed) => happen({ type: "linkDown", failed }),
        onSound: (sound) => speaker?.play(sound),
      });
      if (side === "family") void link.start();
      waiting.forEach((message) => void link?.take(message));
      waiting = [];
    }
    if (link && view.starts > linkStarts) {
      linkStarts = view.starts;
      void link.start();
    }
  }

  function hear(message: Message) {
    happen({ type: "heard", message });
    const details = message.kind === "offer" || message.kind === "reply" || message.kind === "path";
    if (!details || message.to !== phone || message.call !== view.call || message.from !== view.peer) return;
    // Details can come before this phone is ready for them.
    if (link) void link.take(message);
    else waiting.push(message);
  }

  const leave = () => happen({ type: "hangUp" });

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    get: () => view,

    /** Opens the line. Gives back what closes everything again. */
    open() {
      void getServers();
      line = openLine(elderId, { message: hear, up: (up) => happen({ type: "line", up }) });
      ticker = setInterval(() => happen({ type: "tick" }), tickMs);
      // The page is closed or left. Must run before Supabase closes the line, so "bye" still goes out.
      window.addEventListener("pagehide", leave, { capture: true });
      return () => {
        window.removeEventListener("pagehide", leave, { capture: true });
        clearInterval(ticker);
        leave();
        hangUp();
        ring.stop();
        line?.close();
        line = null;
        show({ ...start(side, Date.now()), recording: view.recording, stuck: false });
      };
    },

    call: () => void pickUp({ type: "call", call: crypto.randomUUID() }),
    answer: () => void pickUp({ type: "answer" }),
    decline: () => happen({ type: "decline" }),
    hangUp: leave,
    close: () => happen({ type: "close" }),
    mute: (on: boolean) => happen({ type: "mute", on }),
    recording: (on: boolean) => happen({ type: "recording", on }),
    /** For a phone that wants one more tap before it plays the voice. */
    hearIt: () => speaker?.wake(),
  };
}

export type Room = ReturnType<typeof createRoom>;
