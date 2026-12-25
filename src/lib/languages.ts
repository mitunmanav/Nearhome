/**
 * One table for every language code, because Sarvam's products support different sets.
 * hears: Saaras. speaks: Bulbul. thinks: Sarvam 105B.
 */
export type Language = { code: string; english: string; native: string; speaks: boolean; thinks: boolean };

const full = (code: string, english: string, native: string): Language => ({ code, english, native, speaks: true, thinks: true });
const hearsOnly = (code: string, english: string, native: string): Language => ({ code, english, native, speaks: false, thinks: false });

export const languages: Language[] = [
  full("hi-IN", "Hindi", "हिन्दी"),
  full("bn-IN", "Bengali", "বাংলা"),
  full("ta-IN", "Tamil", "தமிழ்"),
  full("te-IN", "Telugu", "తెలుగు"),
  full("mr-IN", "Marathi", "मराठी"),
  full("gu-IN", "Gujarati", "ગુજરાતી"),
  full("kn-IN", "Kannada", "ಕನ್ನಡ"),
  full("ml-IN", "Malayalam", "മലയാളം"),
  full("pa-IN", "Punjabi", "ਪੰਜਾਬੀ"),
  full("od-IN", "Odia", "ଓଡ଼ିଆ"),
  hearsOnly("as-IN", "Assamese", "অসমীয়া"),
  hearsOnly("ur-IN", "Urdu", "اردو"),
  hearsOnly("ne-IN", "Nepali", "नेपाली"),
  hearsOnly("kok-IN", "Konkani", "कोंकणी"),
  hearsOnly("ks-IN", "Kashmiri", "کٲشُر"),
  hearsOnly("sd-IN", "Sindhi", "سنڌي"),
  hearsOnly("sa-IN", "Sanskrit", "संस्कृतम्"),
  hearsOnly("sat-IN", "Santali", "ᱥᱟᱱᱛᱟᱲᱤ"),
  hearsOnly("mni-IN", "Manipuri", "মৈতৈলোন্"),
  hearsOnly("brx-IN", "Bodo", "बड़ो"),
  hearsOnly("mai-IN", "Maithili", "मैथिली"),
  hearsOnly("doi-IN", "Dogri", "डोगरी"),
  full("en-IN", "English", "English"),
];

const rightToLeft = new Set(["ur-IN", "ks-IN", "sd-IN"]);

export const isLanguage = (code: string) => languages.some((l) => l.code === code);

export function findLanguage(code: string): Language {
  return languages.find((l) => l.code === code) ?? languages[languages.length - 1];
}

/** Values for the HTML lang and dir attributes. */
export function htmlLang(code: string) {
  const short = code.replace("-IN", "");
  return { lang: short === "od" ? "or" : short, dir: rightToLeft.has(code) ? ("rtl" as const) : ("ltr" as const) };
}
