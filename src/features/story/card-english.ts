type Texts = { text_original: string; text_english: string | null };

/** The English to show above the teller's words. Empty English counts as none, and a story told in English has its text once. */
export function englishBeside({ text_original, text_english }: Texts, language: string): string | null {
  if (!text_english?.trim()) return null;
  return language === "en-IN" && text_english.trim() === text_original.trim() ? null : text_english;
}

/** The English of a card, wherever it stands. A story told in English is its own English. */
export function englishOf({ text_original, text_english }: Texts, language: string): string | null {
  if (text_english?.trim()) return text_english;
  return language === "en-IN" && text_original.trim() ? text_original : null;
}
