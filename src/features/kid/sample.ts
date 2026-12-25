import type { KidStory } from "./deck";

/** A made-up family's story, so anyone can look around without an account. An old fable in our own words. */
export const sampleStory: KidStory = {
  title: "The thirsty crow",
  teller: "Nani",
  language: "hi-IN",
  stopAt: 60,
  cards: [
    { position: 1, text_original: "गर्मी की एक दोपहर, एक कौआ बहुत प्यासा था।", text_english: "One hot afternoon, a crow was very thirsty.", start_seconds: 0, end_seconds: 10 },
    { position: 2, text_original: "वह गाँव के ऊपर उड़ता रहा, पर कहीं पानी नहीं मिला।", text_english: "He flew and flew over the village, but found no water anywhere.", start_seconds: 10, end_seconds: 22 },
    { position: 3, text_original: "तभी उसे एक घर के आँगन में एक घड़ा दिखा।", text_english: "Then he saw a clay pot in the yard of a house.", start_seconds: 22, end_seconds: 33 },
    { position: 4, text_original: "घड़े में पानी तो था, पर बहुत नीचे। उसकी चोंच वहाँ तक नहीं पहुँची।", text_english: "There was water in the pot, but far down. His beak couldn't reach it.", start_seconds: 33, end_seconds: 48 },
    { position: 5, text_original: "कौए ने इधर-उधर देखा। पास में छोटे-छोटे कंकड़ पड़े थे।", text_english: "The crow looked around. Some small pebbles were lying nearby.", start_seconds: 48, end_seconds: 60 },
  ],
  words: [
    { position: 1, word: "कौआ", romanised: "kauaa", meaning: "crow", start_seconds: null, end_seconds: null },
    { position: 2, word: "पानी", romanised: "paani", meaning: "water", start_seconds: null, end_seconds: null },
    { position: 3, word: "घड़ा", romanised: "ghadaa", meaning: "clay pot", start_seconds: null, end_seconds: null },
  ],
};
