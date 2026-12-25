import type { Body, Message } from "./message";

type Say = (body: Body) => void;
type Options = {
  pc: RTCPeerConnection;
  /** The family side makes every offer. */
  offers: boolean;
  to: string;
  call: string;
  say: Say;
  onUp: () => void;
  onDown: (failed: boolean) => void;
  onSound: (sound: MediaStream) => void;
};

const sayAgainMs = 3_000;

/**
 * The direct connection between two phones. Messages on the line can get lost, so an offer is
 * repeated until its reply comes. Connection details that arrive before their offer wait here.
 */
export function createLink({ pc, offers, to, call, say, onUp, onDown, onSound }: Options) {
  let round = 0;
  /** The round whose offer or reply from the other phone is in place. */
  let settled = 0;
  let closed = false;
  let early: { round: number; candidate: RTCIceCandidateInit }[] = [];
  // One step after another, because each of them takes a moment.
  let line = Promise.resolve();
  const next = (work: () => Promise<void>) => {
    line = line.then(() => (closed ? undefined : work())).catch(() => undefined);
    return line;
  };

  const sayOwn = () => {
    const own = pc.localDescription;
    if (own) say({ kind: offers ? "offer" : "reply", to, call, round, sdp: own.sdp });
  };

  const add = (candidate: RTCIceCandidateInit) => pc.addIceCandidate(candidate).catch(() => undefined);
  const settle = async (sdp: string) => {
    await pc.setRemoteDescription({ type: offers ? "answer" : "offer", sdp });
    settled = round;
    const waiting = early.filter((path) => path.round === round);
    early = early.filter((path) => path.round > round);
    for (const { candidate } of waiting) await add(candidate);
  };

  pc.onicecandidate = ({ candidate }) => {
    if (!candidate?.candidate) return;
    const { sdpMid, sdpMLineIndex, usernameFragment } = candidate;
    say({ kind: "path", to, call, round, candidate: { candidate: candidate.candidate, sdpMid, sdpMLineIndex, usernameFragment } });
  };
  pc.ontrack = ({ streams, track }) => onSound(streams[0] ?? new MediaStream([track]));
  pc.onconnectionstatechange = () => {
    if (closed) return;
    if (pc.connectionState === "connected") onUp();
    if (pc.connectionState === "disconnected") onDown(false);
    if (pc.connectionState === "failed") onDown(true);
  };

  const timer = setInterval(() => {
    if (offers && round > settled) sayOwn();
  }, sayAgainMs);

  return {
    /** Starts the connection, or starts it again after it dropped. */
    start: () =>
      next(async () => {
        round += 1;
        await pc.setLocalDescription(await pc.createOffer({ iceRestart: round > 1 }));
        sayOwn();
      }),

    take: (message: Message) =>
      next(async () => {
        if (message.kind === "path") {
          if (message.round === settled) await add(message.candidate);
          else if (message.round > settled) early.push(message);
        }
        if (message.kind === "reply" && offers && message.round === round && settled < round) {
          await settle(message.sdp);
          // After a restart the old connection may never have dropped on this side.
          if (pc.connectionState === "connected") onUp();
        }
        if (message.kind === "offer" && !offers) {
          // The reply got lost, so say it again.
          if (message.round === round) return sayOwn();
          if (message.round < round) return;
          round = message.round;
          await settle(message.sdp);
          await pc.setLocalDescription(await pc.createAnswer());
          sayOwn();
        }
      }),

    close() {
      closed = true;
      clearInterval(timer);
      pc.onicecandidate = pc.ontrack = pc.onconnectionstatechange = null;
      pc.close();
    },
  };
}

export type Link = ReturnType<typeof createLink>;
