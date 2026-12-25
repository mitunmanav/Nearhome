/**
 * The one question the app asks aloud, "And then? What happened next?", for each language that
 * Bulbul speaks. It holds no names, so one sound per language serves every family.
 */
const spoken: Record<string, string> = {
  "hi-IN": "और फिर? फिर क्या हुआ?",
  "bn-IN": "তারপর? তারপর কী হল?",
  "ta-IN": "அப்புறம்? அப்புறம் என்ன ஆச்சு?",
  "te-IN": "తర్వాత? తర్వాత ఏమైంది?",
  "mr-IN": "आणि मग? पुढे काय झालं?",
  "gu-IN": "અને પછી? પછી શું થયું?",
  "kn-IN": "ಆಮೇಲೆ? ಆಮೇಲೆ ಏನಾಯ್ತು?",
  "ml-IN": "എന്നിട്ട്? എന്നിട്ട് എന്തുണ്ടായി?",
  "pa-IN": "ਤੇ ਫਿਰ? ਫਿਰ ਕੀ ਹੋਇਆ?",
  "od-IN": "ତା’ପରେ? ତା’ପରେ କ’ଣ ହେଲା?",
  "en-IN": "And then? What happened next?",
};

/** What to say aloud, or nothing if this language can't be spoken. */
export const spokenQuestion = (language: string) => (Object.hasOwn(spoken, language) ? spoken[language] : null);

/** The question as text, and the language it is really written in. */
export function writtenQuestion(language: string) {
  const text = spokenQuestion(language);
  return text ? { text, language } : { text: spoken["en-IN"], language: "en-IN" };
}

/** Where the phone gets the sound. */
export const voiceAddress = (language: string) => (spokenQuestion(language) ? `/api/voice/${language}` : null);

export type Asked = "no" | "waiting" | "heard";

/** One question for the grandparent's screen. */
export type Question = {
  id: string;
  who: string;
  /** The day the story was told, in the grandparent's language. */
  day: string;
  /** How the story starts, in the grandparent's own words. A story used by voice alone has none. */
  opening: string | null;
  /** The language the story was told in. The grandparent may have changed theirs since. */
  language: string;
  /** The child's own voice asking, if a parent agreed and the recording arrived. */
  voice: string | null;
};
