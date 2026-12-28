/** The languages Sarvam's Voice Agents can speak, in a practice call and on the phone. */
const spoken = new Set(["hi-IN", "bn-IN", "gu-IN", "kn-IN", "ml-IN", "mr-IN", "od-IN", "pa-IN", "ta-IN", "te-IN", "en-IN"]);

export const speaksOnPhone = (code: string) => spoken.has(code);
