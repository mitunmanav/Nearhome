import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { soundSeconds } from "@/lib/sound/length";

import { mp3, mp4, mp4InPieces, mp4OfShortFrames, mp4OfUnknownSound, ogg, oggOfLongPackets, wav, webm } from "./sounds";

describe("the length of a recording", () => {
  it.each([
    ["WebM as Chrome records it, with no length in it", webm(28.5), 28.5],
    ["WebM that names its length", webm(12, { says: 12 }), 12],
    ["Ogg", ogg(28), 28],
    ["Ogg with long packets", oggOfLongPackets(28.8), 28.8],
    ["MP4 in one piece", mp4(28.032), 28.032],
    ["MP4 in pieces, as phones record it", mp4InPieces(28.032), 28.032],
    ["MP3", mp3(27.936), 27.936],
    ["MP3 with a title in front", mp3(27.936, { title: true }), 27.936],
    ["WAV", wav(28), 28],
  ])("is measured in %s", async (_, sound, seconds) => {
    expect(await soundSeconds(sound)).toBeCloseTo(seconds, 2);
  });

  it.each([
    ["WebM", webm(90, { says: 1 })],
    ["WebM whose clock stands still", webm(90, { still: true })],
    ["Ogg", ogg(90, { says: 1 })],
    ["MP4", mp4(90.048, 1)],
    ["MP4 whose frames name another length", mp4OfShortFrames(90.048)],
    ["WAV", wav(90, 1)],
  ])("comes from the sound, not from what the file says: %s", async (_, sound) => {
    expect(await soundSeconds(sound)).toBeCloseTo(90, 0);
  });

  it("counts bytes that are no MP3 frame as slow sound", async () => {
    expect(await soundSeconds(mp3(7.2, { noise: 5_000 }))).toBeCloseTo(12.2, 1);
  });

  it("still knows a recording that broke off in the middle", async () => {
    expect(await soundSeconds(webm(10, { cutOff: 5 }))).toBeCloseTo(10, 1);
  });

  it.each([
    ["nothing", new Blob([])],
    ["words", new Blob(["this is no sound at all"])],
    ["only a beginning", new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3])])],
    ["another kind of sound in WebM", webm(5, { codec: "A_NEW" })],
    ["another kind of sound in MP4", mp4OfUnknownSound(5)],
    ["a WAV without sound", wav(0)],
  ])("isn't guessed for %s", async (_, sound) => {
    expect(await soundSeconds(sound)).toBeNull();
  });

  it.each(["note.mp3", "try-nani.mp3"])("knows our own sample %s", async (name) => {
    const seconds = await soundSeconds(new Blob([readFileSync(`public/sample/${name}`)]));
    expect(seconds).toBeGreaterThan(5);
    expect(seconds).toBeLessThan(28);
  });
});
