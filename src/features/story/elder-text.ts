/**
 * Everything the grandparent reads, in their own language.
 * A language without its own text here shows English, because a wrong word is worse than none.
 */
const english = {
  asks: (child: string) => `${child} wants to hear a story from you`,
  how: "Tell it the way you always do. Stop just before the ending, and tell the ending on a call.",
  voiceNote: "Your voice is kept for your family only. A company called Sarvam turns it into text. You can remove any story later.",
  agree: "Yes, I'll tell a story",
  opening: "Opening",
  record: "Tap and start telling",
  stop: "Tap when you reach the exciting part",
  hint: "Stop before the ending",
  listen: "Listen",
  pause: "Pause",
  again: "Tell it again",
  send: "Send the story",
  sending: "Sending",
  sent: (child: string) => `Sent. This is ${child}'s bedtime story.`,
  sentMore: "When they ask what happened next, tell them on a call.",
  another: "Tell another story",
  kept: "Your last story is still on this phone. It wasn't sent.",
  noSignal: "It hasn't gone yet. The story is safe on this phone. Check the internet, then send it again.",
  noMic: "The microphone is off. Tap the icon beside the web address, allow the microphone, then try again.",
  tooShort: "That was very short. Tell a little more.",
  yours: "Stories you told",
  remove: "Remove",
  removeSure: "Remove this story for everyone? It can't be brought back.",
};

export type ElderText = typeof english;

const hindi: ElderText = {
  asks: (child) => `${child} को आपसे कहानी सुननी है`,
  how: "जैसे हमेशा सुनाते हैं, वैसे ही सुनाइए। अंत से ठीक पहले रुक जाइए। अंत फ़ोन पर बताइएगा।",
  voiceNote: "आपकी आवाज़ सिर्फ़ आपके परिवार के लिए रखी जाती है। सर्वम नाम की कंपनी उसे लिखाई में बदलती है। आप कोई भी कहानी बाद में हटा सकते हैं।",
  agree: "हाँ, कहानी सुनाते हैं",
  opening: "खुल रहा है",
  record: "दबाइए और सुनाना शुरू कीजिए",
  stop: "रोमांचक जगह आते ही दबाइए",
  hint: "अंत से पहले रुकिए",
  listen: "सुनिए",
  pause: "रोकिए",
  again: "फिर से सुनाइए",
  send: "कहानी भेजिए",
  sending: "जा रही है",
  sent: (child) => `भेज दी। यह ${child} की सोते समय की कहानी है।`,
  sentMore: "जब पूछा जाए कि फिर क्या हुआ, तो फ़ोन पर बताइएगा।",
  another: "एक और कहानी सुनाइए",
  kept: "आपकी पिछली कहानी इसी फ़ोन में है। वह भेजी नहीं गई थी।",
  noSignal: "अभी नहीं गई। कहानी इस फ़ोन में सुरक्षित है। इंटरनेट देखकर फिर से भेजिए।",
  noMic: "माइक बंद है। वेब पते के पास वाला निशान दबाइए, माइक की अनुमति दीजिए, फिर कोशिश कीजिए।",
  tooShort: "यह बहुत छोटी थी। थोड़ा और सुनाइए।",
  yours: "आपकी सुनाई कहानियाँ",
  remove: "हटाइए",
  removeSure: "यह कहानी सबके लिए हटा दें? यह वापस नहीं आएगी।",
};

const tamil: ElderText = {
  asks: (child) => `${child}-க்கு உங்களிடம் கதை கேட்க ஆசை`,
  how: "எப்போதும் சொல்வது போலவே சொல்லுங்கள். முடிவுக்குச் சற்று முன் நிறுத்துங்கள். முடிவை போனில் சொல்லுங்கள்.",
  voiceNote: "உங்கள் குரல் உங்கள் குடும்பத்துக்கு மட்டுமே வைக்கப்படும். சர்வம் என்ற நிறுவனம் அதை எழுத்தாக மாற்றும். எந்தக் கதையையும் பிறகு நீக்கலாம்.",
  agree: "சரி, கதை சொல்கிறேன்",
  opening: "திறக்கிறது",
  record: "தட்டி, சொல்லத் தொடங்குங்கள்",
  stop: "சுவாரசியமான இடம் வந்ததும் தட்டுங்கள்",
  hint: "முடிவுக்கு முன் நிறுத்துங்கள்",
  listen: "கேளுங்கள்",
  pause: "நிறுத்துங்கள்",
  again: "மீண்டும் சொல்லுங்கள்",
  send: "கதையை அனுப்புங்கள்",
  sending: "போகிறது",
  sent: (child) => `அனுப்பியாச்சு. இது ${child}-க்கு தூங்கும் நேரக் கதை.`,
  sentMore: "அப்புறம் என்ன ஆச்சு என்று கேட்டால், போனில் சொல்லுங்கள்.",
  another: "இன்னொரு கதை சொல்லுங்கள்",
  kept: "உங்கள் கடைசிக் கதை இந்த போனில் இருக்கிறது. அது அனுப்பப்படவில்லை.",
  noSignal: "இன்னும் போகவில்லை. கதை இந்த போனில் பத்திரமாக இருக்கிறது. இணையத்தைப் பார்த்து மீண்டும் அனுப்புங்கள்.",
  noMic: "மைக் அணைந்திருக்கிறது. இணைய முகவரிக்கு அருகில் உள்ள குறியைத் தட்டி, மைக்கை அனுமதித்து, மீண்டும் முயலுங்கள்.",
  tooShort: "மிகச் சிறியதாக இருந்தது. இன்னும் கொஞ்சம் சொல்லுங்கள்.",
  yours: "நீங்கள் சொன்ன கதைகள்",
  remove: "நீக்குங்கள்",
  removeSure: "இந்தக் கதையை எல்லோருக்கும் நீக்கலாமா? திரும்பப் பெற முடியாது.",
};

const bengali: ElderText = {
  asks: (child) => `${child} আপনার কাছে গল্প শুনতে চায়`,
  how: "যেমন সবসময় বলেন, তেমনই বলুন। শেষের ঠিক আগে থামুন। শেষটা ফোনে বলবেন।",
  voiceNote: "আপনার গলা শুধু আপনার পরিবারের জন্য রাখা হয়। সর্বম নামের একটি কোম্পানি সেটা লেখায় বদলে দেয়। পরে যেকোনো গল্প মুছে দিতে পারবেন।",
  agree: "হ্যাঁ, গল্প বলব",
  opening: "খুলছে",
  record: "চাপুন আর বলতে শুরু করুন",
  stop: "মজার জায়গায় এলেই চাপুন",
  hint: "শেষের আগে থামুন",
  listen: "শুনুন",
  pause: "থামান",
  again: "আবার বলুন",
  send: "গল্পটা পাঠান",
  sending: "যাচ্ছে",
  sent: (child) => `পাঠানো হয়েছে। এটা ${child}-এর ঘুমের আগের গল্প।`,
  sentMore: "তারপর কী হল জিজ্ঞেস করলে, ফোনে বলবেন।",
  another: "আরেকটা গল্প বলুন",
  kept: "আপনার আগের গল্পটা এই ফোনেই আছে। পাঠানো হয়নি।",
  noSignal: "এখনও যায়নি। গল্পটা এই ফোনে নিরাপদে আছে। ইন্টারনেট দেখে আবার পাঠান।",
  noMic: "মাইক বন্ধ আছে। ওয়েব ঠিকানার পাশের চিহ্নে চাপুন, মাইকের অনুমতি দিন, তারপর আবার চেষ্টা করুন।",
  tooShort: "খুব ছোট ছিল। আর একটু বলুন।",
  yours: "আপনার বলা গল্প",
  remove: "মুছুন",
  removeSure: "গল্পটা সবার জন্য মুছে দেবেন? আর ফেরানো যাবে না।",
};

const own: Record<string, ElderText> = { "hi-IN": hindi, "ta-IN": tamil, "bn-IN": bengali };

/** The text, and the language it is really written in, for screen readers. */
export function elderText(language: string) {
  return own[language] ? { text: own[language], lang: language.slice(0, 2) } : { text: english, lang: "en" };
}
