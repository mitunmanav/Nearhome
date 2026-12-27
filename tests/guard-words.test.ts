import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { says as recipeSays } from "@/features/recipe/try-recipe";
import { englishSays } from "@/features/sample/english-voice";
import { practiceEndOn, practiceMessages } from "@/features/sample/practice-plan";
import { questionSays } from "@/features/sample/questions";
import { says as storySays } from "@/features/sample/try-story";

const slow = "That was a lot in a short time. Take a break of half an hour, then go on. The sample family always works.";

describe("the words for a pause", () => {
  it("are the same on every visitor screen and in the practice end", () => {
    expect([storySays.slow, recipeSays.slow, englishSays.slow, questionSays.slow, practiceMessages.slow]).toEqual(Array(5).fill(slow));
    expect(practiceEndOn("slow", false)).toEqual({ stage: "intro", problem: slow });
    expect(practiceEndOn("slow", true)).toEqual({ stage: "intro", problem: slow });
  });
});
