import { beforeEach, describe, expect, it, vi } from "vitest";

import { longestTrySeconds, mostBytes, tryRequest } from "@/features/sample/try-limits";
import { checkAudioFile, canonicalAudioType, storyAudioLimits, type AudioLimits } from "@/features/record/audio-file";
import { checkPhotoFile, mostPhotoBytes, mostPhotoInputBytes, photoTypeOf } from "@/features/recipe/limits";
import { prepareRecipePhoto, forReading } from "@/features/recipe/photo-file";
import { sendRecording } from "@/features/record/send";
import { sendRecipe } from "@/features/recipe/send";
import { isPermanentUploadError, isQuotaError, StorageQuotaError } from "@/lib/send-file";

const file = (name: string, type: string, size = 10) => Object.assign(new Blob([new Uint8Array(Math.min(size, 64))], { type }), { name }) as File;
const sized = (name: string, type: string, size: number) => ({ name, type, size }) as File;
const measure = (seconds: number) => vi.fn(async () => seconds);
const { insert, update, upload } = vi.hoisted(() => ({
  insert: vi.fn(),
  update: vi.fn(),
  upload: vi.fn(),
}));
vi.mock("@/lib/supabase/client", () => ({
  browserClient: () => ({
    from: () => ({
      insert,
      update: () => ({ eq: () => ({ eq: update }) }),
    }),
    storage: { from: () => ({ upload, info: vi.fn(async () => ({ data: { size: 5 } })) }) },
  }),
}));


describe("speech file types", () => {
  it("accepts common speech types and reads empty or generic types from the extension", () => {
    expect(canonicalAudioType({ name: "a.mp3", type: "audio/mpeg" })).toBe("audio/mpeg");
    expect(canonicalAudioType({ name: "a.m4a", type: "audio/x-m4a" })).toBe("audio/mp4");
    expect(canonicalAudioType({ name: "a.wav", type: "audio/wav" })).toBe("audio/wav");
    expect(canonicalAudioType({ name: "a.webm", type: "audio/webm;codecs=opus" })).toBe("audio/webm");
    expect(canonicalAudioType({ name: "a.ogg", type: "audio/ogg" })).toBe("audio/ogg");
    expect(canonicalAudioType({ name: "voice.wav", type: "" })).toBe("audio/wav");
    expect(canonicalAudioType({ name: "voice.m4a", type: "application/octet-stream" })).toBe("audio/mp4");
  });

  it("rejects unsupported, unknown and empty-type files", () => {
    expect(canonicalAudioType({ name: "a.flac", type: "audio/flac" })).toBeNull();
    expect(canonicalAudioType({ name: "a.aac", type: "audio/aac" })).toBeNull();
    expect(canonicalAudioType({ name: "a.txt", type: "text/plain" })).toBeNull();
    expect(canonicalAudioType({ name: "a.mp4", type: "video/mp4" })).toBeNull();
    expect(canonicalAudioType({ name: "a", type: "" })).toBeNull();
    expect(canonicalAudioType({ name: "a.mp3", type: "audio/x-mp3" })).toBe("audio/mpeg");
  });
});

describe("checking a speech file before decoding", () => {
  const limits: AudioLimits = { mostBytes: 1000, shortestSeconds: 5, longestSeconds: 28 };

  it("refuses empty, wrong type and too big files without decoding them", async () => {
    const never = vi.fn(async () => 10);
    expect(await checkAudioFile(sized("a.mp3", "audio/mpeg", 0), limits, never)).toEqual({ ok: false, problem: "empty" });
    expect(await checkAudioFile(sized("a.txt", "text/plain", 10), limits, never)).toEqual({ ok: false, problem: "type" });
    expect(await checkAudioFile(sized("a.wav", "audio/wav", 1001), limits, never)).toEqual({ ok: false, problem: "big" });
    expect(never).not.toHaveBeenCalled();
  });

  it("checks the measured length after decoding, with inclusive edges", async () => {
    expect(await checkAudioFile(file("a.wav", "audio/wav"), limits, measure(4.99))).toEqual({ ok: false, problem: "short" });
    expect(await checkAudioFile(file("a.wav", "audio/wav"), limits, measure(28.01))).toEqual({ ok: false, problem: "long" });
    expect(await checkAudioFile(file("a.wav", "audio/wav"), limits, vi.fn(async () => { throw new Error("bad"); }))).toEqual({ ok: false, problem: "unreadable" });
    expect(await checkAudioFile(file("a.wav", "audio/wav"), limits, measure(5))).toMatchObject({ ok: true, take: { type: "audio/wav", seconds: 5 } });
    expect(await checkAudioFile(sized("a.mp3", "audio/mpeg", 1000), limits, measure(28))).toMatchObject({ ok: true, take: { type: "audio/mpeg", seconds: 28 } });
  });

  it("uses the family limits for saved stories and the existing visitor limits for demos", async () => {
    expect(storyAudioLimits).toEqual({ mostBytes: 8 * 1024 * 1024, shortestSeconds: 5, longestSeconds: 600 });
    expect(longestTrySeconds).toBe(28);
    expect(mostBytes).toBe(1_500_000);
    expect(await checkAudioFile(sized("a.wav", "audio/wav", 8 * 1024 * 1024), storyAudioLimits, measure(600))).toMatchObject({ ok: true });
    expect(await checkAudioFile(sized("a.wav", "audio/wav", 8 * 1024 * 1024 + 1), storyAudioLimits, measure(600))).toEqual({ ok: false, problem: "big" });
    expect(await checkAudioFile(sized("a.wav", "audio/wav", 1_500_001), { mostBytes, shortestSeconds: 5, longestSeconds: longestTrySeconds }, measure(10))).toEqual({ ok: false, problem: "big" });
  });

  it("lets the visitor route accept the same five speech types", () => {
    for (const type of ["audio/mpeg", "audio/mp4", "audio/wav", "audio/webm", "audio/ogg"]) expect(tryRequest.safeParse({ type, language: "hi-IN" }).success).toBe(true);
    for (const wrong of ["audio/flac", "audio/aac", "text/plain", null]) expect(tryRequest.safeParse({ type: wrong, language: "hi-IN" }).success).toBe(false);
  });
});

describe("recipe photos", () => {
  it("checks type, size and emptiness before decode", () => {
    expect(mostPhotoInputBytes).toBe(12 * 1024 * 1024);
    expect(mostPhotoBytes).toBe(2 * 1024 * 1024);
    expect(checkPhotoFile(sized("a.jpg", "image/jpeg", 0))).toBe("empty");
    expect(checkPhotoFile(sized("a.svg", "image/svg+xml", 10))).toBe("type");
    expect(checkPhotoFile(sized("a.gif", "image/gif", 10))).toBe("type");
    expect(checkPhotoFile(sized("a.jpg", "image/jpeg", 12 * 1024 * 1024 + 1))).toBe("big");
    expect(checkPhotoFile(sized("a.jpg", "image/jpeg", 12 * 1024 * 1024))).toBeNull();
    for (const [name, type] of [
      ["a.jpg", "image/jpeg"],
      ["a.png", "image/png"],
      ["a.webp", "image/webp"],
      ["a.heic", "image/heic"],
      ["a.heif", "image/heif"],
    ]) expect(photoTypeOf({ name, type })).toBe(type);
    expect(photoTypeOf({ name: "a.png", type: "" })).toBe("image/png");
    expect(photoTypeOf({ name: "a.bmp", type: "image/bmp" })).toBeNull();
  });

  it("does not decode a bad file, and turns decode or size failures into clean problems", async () => {
    const load = vi.fn(async () => { throw new Error("should not run"); });
    expect(await prepareRecipePhoto(sized("a.txt", "text/plain", 10), load)).toEqual({ ok: false, problem: "type" });
    expect(load).not.toHaveBeenCalled();
    expect(await prepareRecipePhoto(sized("a.jpg", "image/jpeg", 10), vi.fn(async () => { throw new Error("decode"); }))).toEqual({ ok: false, problem: "unreadable" });
    expect(await prepareRecipePhoto(sized("a.jpg", "image/jpeg", 10), vi.fn(async () => { throw new Error("picture too large"); }))).toEqual({ ok: false, problem: "reduce" });
    const picture = { file: new Blob(["x"], { type: "image/jpeg" }), width: 100, height: 80 };
    expect(await prepareRecipePhoto(sized("a.jpg", "image/jpeg", 10), vi.fn(async () => picture))).toEqual({ ok: true, picture });
    expect(forReading.mostBytes).toBe(mostPhotoBytes);
  });
});

describe("upload failures", () => {
  it("recognises a permanent quota refusal separately from a network drop", () => {
    expect(isQuotaError(new StorageQuotaError())).toBe(true);
    expect(isQuotaError({ code: "P0001", message: "storage_quota" })).toBe(true);
    expect(isPermanentUploadError(new StorageQuotaError())).toBe(true);
    expect(isPermanentUploadError(new Error("new row violates row-level security policy"))).toBe(true);
    expect(isPermanentUploadError(new TypeError("Failed to fetch"))).toBe(false);
    expect(isPermanentUploadError(new Error("The resource already exists"))).toBe(false);
  });


  const recording = { id: "11111111-1111-1111-1111-111111111111", familyId: "f", tellerId: "t", language: "hi-IN", sound: new Blob(["sound"]), type: "audio/webm", seconds: 10 };
  const photo = { file: new Blob(["photo"]), width: 10, height: 10 };
  const recipe = { id: "22222222-2222-2222-2222-222222222222", familyId: "f", tellerId: "t", language: "hi-IN", photo };

  beforeEach(() => {
    insert.mockReset().mockResolvedValue({ error: null });
    update.mockReset().mockResolvedValue({ error: null });
    upload.mockReset().mockResolvedValue({ error: null });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
  });

  it("raises a clean quota error before uploading a story, and still recognises the same id retry", async () => {
    insert.mockResolvedValue({ error: { code: "P0001", message: "storage_quota" } });
    await expect(sendRecording(recording)).rejects.toBeInstanceOf(StorageQuotaError);
    expect(upload).not.toHaveBeenCalled();
    insert.mockResolvedValue({ error: { code: "23505", message: "duplicate key" } });
    await expect(sendRecording(recording)).resolves.toBeUndefined();
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it("does the same for a recipe and keeps network errors retryable", async () => {
    insert.mockResolvedValue({ error: { code: "P0001", message: "storage_quota" } });
    await expect(sendRecipe(recipe)).rejects.toBeInstanceOf(StorageQuotaError);
    insert.mockResolvedValue({ error: new TypeError("Failed to fetch") });
    const error = await sendRecipe(recipe).catch((caught) => caught);
    expect(error).toBeInstanceOf(TypeError);
    expect(isPermanentUploadError(error)).toBe(false);
  });
});
