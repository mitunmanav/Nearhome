/** A tenth of a second of silence. */
function silence() {
  const samples = 800;
  const bytes = new Uint8Array(44 + samples).fill(128, 44);
  const view = new DataView(bytes.buffer);
  const word = (at: number, text: string) => [...text].forEach((letter, i) => view.setUint8(at + i, letter.charCodeAt(0)));
  word(0, "RIFF");
  view.setUint32(4, 36 + samples, true);
  word(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  word(36, "data");
  view.setUint32(40, samples, true);
  return new Blob([bytes], { type: "audio/wav" });
}

/** Plays the other person's voice. */
export function createSpeaker(onStuck: (stuck: boolean) => void) {
  const player = new Audio();
  let address = "";
  const play = () =>
    player.play().then(
      () => onStuck(false),
      (error: unknown) => {
        if (error instanceof DOMException && error.name === "NotAllowedError") onStuck(true);
      },
    );
  return {
    /** Call this inside a tap. iPhones only let a player speak later if it was started by a tap. */
    wake() {
      // Nothing else on the page may talk into the call, such as a story being listened to.
      document.querySelectorAll("audio").forEach((other) => other.pause());
      if (player.srcObject) return void play();
      address ||= URL.createObjectURL(silence());
      player.src = address;
      void player.play().catch(() => undefined);
    },
    play(sound: MediaStream) {
      player.srcObject = sound;
      void play();
    },
    stop() {
      player.pause();
      player.srcObject = null;
      player.removeAttribute("src");
      URL.revokeObjectURL(address);
      address = "";
    },
  };
}

/** Two soft notes. A phone that wants a tap first stays silent, and the screen still shows the call. */
export function createRing() {
  let context: AudioContext | null = null;
  const chime = () => {
    if (!context || context.state !== "running") return;
    [523, 659].forEach((pitch, i) => {
      const from = context!.currentTime + i * 0.35;
      const note = context!.createOscillator();
      const volume = context!.createGain();
      note.frequency.value = pitch;
      volume.gain.setValueAtTime(0, from);
      volume.gain.linearRampToValueAtTime(0.12, from + 0.05);
      volume.gain.exponentialRampToValueAtTime(0.001, from + 0.9);
      note.connect(volume).connect(context!.destination);
      note.start(from);
      note.stop(from + 1);
    });
  };
  let timer: ReturnType<typeof setInterval> | undefined;
  return {
    start() {
      if (timer) return;
      try {
        context = new AudioContext();
      } catch {
        return;
      }
      setTimeout(chime, 100);
      timer = setInterval(chime, 3_000);
    },
    stop() {
      clearInterval(timer);
      timer = undefined;
      void context?.close().catch(() => undefined);
      context = null;
    },
  };
}
