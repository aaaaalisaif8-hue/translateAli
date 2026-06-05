/**
 * Robust Client-Side Offline Translation Utility
 * Decoupled dictionary tracking common phrases and words for bidirectional English-Arabic translation without internet.
 */

// Common bidirectional phrases (Exact or substring matches)
const OFFLINE_PHRASES: { [key: string]: { ar: string; en: string } } = {
  "السلام عليكم": { ar: "السلام عليكم", en: "Peace be upon you / Hello" },
  "مرحبا": { ar: "مرحباً", en: "Hello / Welcome" },
  "مرحباً": { ar: "مرحباً", en: "Hello / Welcome" },
  "أهلاً وسهلاً": { ar: "أهلاً وسهلاً", en: "Welcome" },
  "كيف حالك": { ar: "كيف حالك؟", en: "How are you?" },
  "كيف حالك؟": { ar: "كيف حالك؟", en: "How are you?" },
  "الحمد لله": { ar: "الحمد لله", en: "Praise be to God (I am good)" },
  "شكرا": { ar: "شكراً", en: "Thank you" },
  "شكراً": { ar: "شكراً", en: "Thank you" },
  "شكراً جزيلاً": { ar: "شكراً جزيلاً", en: "Thank you very much" },
  "عفوا": { ar: "عفواً", en: "You're welcome / Excuse me" },
  "عفواً": { ar: "عفواً", en: "You're welcome / Excuse me" },
  "من فضلك": { ar: "من فضلك", en: "Please" },
  "أرجوك": { ar: "أرجوك", en: "Please" },
  "نعم": { ar: "نعم", en: "Yes" },
  "لا": { ar: "لا", en: "No" },
  "صباح الخير": { ar: "صباح الخير", en: "Good morning" },
  "مساء الخير": { ar: "مساء الخير", en: "Good evening" },
  "تصبح على خير": { ar: "تصبح على خير", en: "Good night" },
  "مع السلامة": { ar: "مع السلامة", en: "Goodbye" },
  "إلى اللقاء": { ar: "إلى اللقاء", en: "See you later" },
  "أنا بخير": { ar: "أنا بخير", en: "I am fine" },
  "أنا من العراق": { ar: "أنا من العراق", en: "I am from Iraq" },
  "ما اسمك": { ar: "ما اسمك؟", en: "What is your name?" },
  "ما اسمك؟": { ar: "ما اسمك؟", en: "What is your name?" },
  "اسمي": { ar: "اسمي...", en: "My name is..." },
  "أين الحمام": { ar: "أين الحمام؟", en: "Where is the bathroom?" },
  "أين الحمام؟": { ar: "أين الحمام؟", en: "Where is the bathroom?" },
  "أين الفندق": { ar: "أين الفندق؟", en: "Where is the hotel?" },
  "أين الفندق؟": { ar: "أين الفندق؟", en: "Where is the hotel?" },
  "أين المستشفى": { ar: "أين المستشفى؟", en: "Where is the hospital?" },
  "أين المستشفى؟": { ar: "أين المستشفى؟", en: "Where is the hospital?" },
  "أين المطعم": { ar: "أين المطعم؟", en: "Where is the restaurant?" },
  "أين المطعم؟": { ar: "أين المطعم؟", en: "Where is the restaurant?" },
  "أين المطار": { ar: "أين المطار؟", en: "Where is the airport?" },
  "أين المطار؟": { ar: "أين المطار؟", en: "Where is the airport?" },
  "كم السعر": { ar: "كم السعر؟", en: "How much is the price?" },
  "كم السعر؟": { ar: "كم السعر؟", en: "How much is the price?" },
  "كم سعر هذا": { ar: "كم سعر هذا؟", en: "How much is this?" },
  "كم سعر هذا؟": { ar: "كم سعر هذا؟", en: "How much is this?" },
  "ساعدني": { ar: "ساعدني", en: "Help me" },
  "النجدة": { ar: "النجدة!", en: "Help / Emergency" },
  "أنا أحبك": { ar: "أنا أحبك", en: "I love you" },
  "أنا لا أفهم": { ar: "أنا لا أفهم", en: "I do not understand" },
  "أنا لا أتحدث الإنجليزية": { ar: "أنا لا أتحدث الإنجليزية", en: "I do not speak English" },
  "تكلم ببطء": { ar: "تكلم ببطء", en: "Speak slowly" },
  "هل تتكلم الإنجليزية": { ar: "هل تتكلم الإنجليزية؟", en: "Do you speak English?" },
  "هل تتكلم الإنجليزية؟": { ar: "هل تتكلم الإنجليزية؟", en: "Do you speak English?" },
  "هل تتكلم العربية": { ar: "هل تتكلم العربية؟", en: "Do you speak Arabic?" },
  "هل تتكلم العربية؟": { ar: "هل تتكلم العربية؟", en: "Do you speak Arabic?" },
  "أريد ماء": { ar: "أريد ماء", en: "I want water" },
  "أريد طعاما": { ar: "أريد طعاماً", en: "I want food" },
  "أريد قهوة": { ar: "أريد قهوة", en: "I want coffee" },
  "أنا جائع": { ar: "أنا جائع", en: "I am hungry" },
  "أنا مريض": { ar: "أنا مريض", en: "I am sick" },
  "سعيد برؤيتك": { ar: "سعيد برؤيتك", en: "Nice to meet you" },
  "فرصة سعيدة": { ar: "فرصة سعيدة", en: "Nice meeting you" },
  "كيف طقس اليوم": { ar: "كيف حال الطقس اليوم؟", en: "How is the weather today?" },
  "كيف حال الطقس اليوم؟": { ar: "كيف حال الطقس اليوم؟", en: "How is the weather today?" },
  "أنا متعب": { ar: "أنا متعب", en: "I am tired" },
  "الساعة كم": { ar: "كم الساعة؟", en: "What time is it?" },
  "كم الساعة الآن؟": { ar: "كم الساعة الآن؟", en: "What time is it now?" },
  "كم الساعة؟": { ar: "كم الساعة؟", en: "What time is it?" },
};

// Word level mapping for literal word-by-word conversion fallbacks
const AR_TO_EN_WORDS: { [key: string]: string } = {
  "أنا": "I",
  "انت": "you",
  "أنت": "you",
  "هو": "he",
  "هي": "she",
  "نحن": "we",
  "هم": "they",
  "هذا": "this",
  "هذه": "this",
  "ذلك": "that",
  "في": "in",
  "على": "on",
  "من": "from / of",
  "إلى": "to",
  "مع": "with",
  "و": "and",
  "أو": "or",
  "لا": "no / not",
  "نعم": "yes",
  "ما": "what",
  "ماذا": "what",
  "كيف": "how",
  "أين": "where",
  "متى": "when",
  "لماذا": "why",
  "كم": "how much / how many",
  "من؟": "who?",
  "مرحبا": "hello",
  "مرحباً": "hello",
  "شكرا": "thanks",
  "شكراً": "thank you",
  "جميل": "beautiful / nice",
  "كبير": "big",
  "صغير": "small",
  "جديد": "new",
  "قديم": "old",
  "جيد": "good",
  "سيء": "bad",
  "سريع": "fast",
  "بطيء": "slow",
  "سهل": "easy",
  "صعب": "hard / difficult",
  "اليوم": "today",
  "غدا": "tomorrow",
  "أمس": "yesterday",
  "الساعة": "the clock / hour / time",
  "الوقت": "time",
  "ماء": "water",
  "طعام": "food",
  "خبز": "bread",
  "حليب": "milk",
  "شاي": "tea",
  "قهوة": "coffee",
  "حساب": "bill / account",
  "مال": "money",
  "نقود": "money",
  "سعر": "price",
  "فندق": "hotel",
  "مطعم": "restaurant",
  "مستشفى": "hospital",
  "مدرسة": "school",
  "جامعة": "university",
  "طبيب": "doctor",
  "شرطة": "police",
  "مطار": "airport",
  "مترو": "metro",
  "قطار": "train",
  "حافلة": "bus",
  "طائرة": "airplane",
  "سيارة": "car",
  "طريق": "road / street",
  "مفتاح": "key",
  "غرفة": "room",
  "حجز": "booking / reservation",
  "تذكرة": "ticket",
  "جواز": "passport",
  "سفر": "travel",
  "مدينة": "city",
  "بلد": "country",
  "سوق": "market",
  "مكتبة": "library / bookstore",
  "صيدلية": "pharmacy",
  "مساعدة": "help",
  "ساعدني": "help me",
  "مريض": "sick",
  "ألم": "pain",
  "حب": "love",
  "أحب": "love / like",
  "يريد": "want",
  "أريد": "I want",
  "يذهب": "go",
  "أذهب": "I go",
  "ياكل": "eat",
  "أشرب": "I drink",
  "يتكلم": "speak",
  "افهم": "understand",
  "أفهم": "I understand",
  "أعرف": "I know",
  "لا أعرف": "I don't know",
  "طقس": "weather",
  "بارد": "cold",
  "حار": "hot",
  "ممطر": "rainy",
  "شمس": "sun",
  "نور": "light",
  "شغل": "work / job",
  "عمل": "work",
  "رجل": "man",
  "امرأة": "woman",
  "ولد": "boy",
  "بنت": "girl",
  "أب": "father",
  "أم": "mother",
  "صديق": "friend",
  "اخ": "brother",
  "أخ": "brother",
  "اخت": "sister",
  "أخت": "sister",
  "عراق": "Iraq",
  "العراق": "Iraq",
  "كتاب": "book",
  "قلم": "pen",
  "هاتف": "phone",
  "تلفون": "phone",
  "جوال": "mobile",
  "كمبيوتر": "computer",
  "حاسوب": "computer",
  "إنترنت": "internet",
  "شبكة": "network",
  "مفتوح": "open",
  "مغلق": "closed",
  "تحدث": "speak / talk",
  "ترجمة": "translation",
  "صوت": "voice / sound",
};

const EN_TO_AR_WORDS: { [key: string]: string } = {
  "i": "أنا",
  "you": "أنت / أنتم",
  "he": "هو",
  "she": "هي",
  "we": "نحن",
  "they": "هم",
  "this": "هذا / هذه",
  "that": "ذلك / تلك",
  "here": "هنا",
  "there": "هناك",
  "in": "في",
  "on": "على",
  "at": "في / عند",
  "from": "من",
  "to": "إلى",
  "with": "مع",
  "and": "و",
  "or": "أو",
  "no": "لا",
  "not": "ليس / لا",
  "yes": "نعم",
  "what": "ماذا / ما",
  "how": "كيف",
  "where": "أين",
  "when": "متى",
  "why": "لماذا",
  "how much": "كم سعر",
  "how many": "كم عدد",
  "who": "من",
  "hello": "مرحباً",
  "hi": "أهلاً",
  "welcome": "أهلاً وسهلاً",
  "thank you": "شكراً لك",
  "thanks": "شكراً",
  "please": "من فضلك",
  "sorry": "أسف / نعتذر",
  "excuse me": "عذراً / عفواً",
  "beautiful": "جميل",
  "nice": "لطيف / جميل",
  "big": "كبير",
  "small": "صغير",
  "new": "جديد",
  "old": "قديم",
  "good": "جيد",
  "fine": "بخير",
  "bad": "سيء",
  "fast": "سريع",
  "slow": "بطيء",
  "easy": "سهل",
  "hard": "صعب",
  "difficult": "صعب",
  "today": "اليوم",
  "tomorrow": "غداً",
  "yesterday": "أمس",
  "time": "الوقت / الزمن",
  "clock": "الساعة",
  "hour": "ساعة",
  "water": "ماء",
  "food": "طعام",
  "bread": "خبز",
  "milk": "حليب",
  "tea": "شاي",
  "coffee": "قهوة",
  "bill": "الحساب / الفاتورة",
  "money": "نقود / فلوس",
  "price": "السعر",
  "hotel": "فندق",
  "restaurant": "مطعم",
  "hospital": "مستشفى",
  "school": "مدرسة",
  "university": "جامعة",
  "doctor": "طبيب",
  "police": "شرطة",
  "airport": "مطار",
  "metro": "مترو",
  "train": "قطار",
  "bus": "حافلة",
  "airplane": "طائرة",
  "car": "سيارة",
  "road": "طريق / شارع",
  "street": "شارع",
  "key": "مفتاح",
  "room": "غرفة",
  "booking": "حجز",
  "reservation": "حجز",
  "ticket": "تذكرة",
  "passport": "جواز سفر",
  "travel": "سفر",
  "city": "مدينة",
  "country": "بلد",
  "market": "سوق",
  "pharmacy": "صيدلية",
  "help": "مساعدة / نجدة",
  "help me": "ساعدني",
  "sick": "مريض",
  "pain": "ألم",
  "love": "حب / أحب",
  "want": "يريد / أريد",
  "i want": "أريد",
  "go": "يذهب / اذهب",
  "eat": "يأكل",
  "drink": "يشرب",
  "speak": "يتحدث / تكلم",
  "talk": "يتكلم",
  "understand": "يفهم",
  "i understand": "أفهم",
  "know": "يعرف",
  "i know": "أعرف",
  "weather": "الطقس",
  "cold": "بارد",
  "hot": "حار",
  "rainy": "ممطر",
  "sun": "شمس",
  "light": "ضوء / نور",
  "work": "عمل / شغل",
  "job": "وظيفة / عمل",
  "man": "رجل",
  "woman": "امرأة",
  "boy": "ولد",
  "girl": "بنت",
  "father": "أب",
  "mother": "أم",
  "friend": "صديق",
  "brother": "أخ",
  "sister": "أخت",
  "iraq": "العراق",
  "book": "كتاب",
  "pen": "قلم",
  "phone": "هاتف",
  "mobile": "جوال / موبايل",
  "computer": "حاسوب / كمبيوتر",
  "internet": "إنترنت",
  "network": "شبكة",
  "open": "مفتوح",
  "closed": "مغلق",
  "translation": "ترجمة",
  "translator": "مترجم",
  "voice": "صوت",
  "sound": "صوت",
};

/**
 * Normalizes input string for reliable offline matching
 */
const normalizeText = (text: string): string => {
  return text
    .trim()
    .toLowerCase()
    .replace(/[؟.,\/#!$%\^&\*;:{}=\-_`~()]/g, "") // Remove common punctuations
    .replace(/\s+/g, " "); // Collapse multiple spaces
};

/**
 * Main offline translation orchestrator
 * Bidirectional translation: AR <-> EN matching
 */
export const translateOffline = (
  text: string,
  sourceLang: string,
  targetLang: string
): { 
  translation: string; 
  method: 'exact' | 'word-by-word' | 'none'; 
  matchedCount: number 
} => {
  if (!text || !text.trim()) {
    return { translation: "", method: 'none', matchedCount: 0 };
  }

  const rawInput = text.trim();
  const normalizedInput = normalizeText(rawInput);

  // --- Step 1: Search in full phrases dictionary ---
  // A. Check exact matches first
  for (const phraseKey of Object.keys(OFFLINE_PHRASES)) {
    const item = OFFLINE_PHRASES[phraseKey];
    const normalizedKey = normalizeText(phraseKey);
    const normalizedEn = normalizeText(item.en);

    // If source is detected or explicitly Arabic
    if (normalizedInput === normalizedKey) {
      return {
        translation: item.en,
        method: 'exact',
        matchedCount: 1
      };
    }
    // If source is English
    if (normalizedInput === normalizedEn) {
      return {
        translation: item.ar,
        method: 'exact',
        matchedCount: 1
      };
    }
  }

  // B. Check substring phrase containment
  for (const phraseKey of Object.keys(OFFLINE_PHRASES)) {
    const item = OFFLINE_PHRASES[phraseKey];
    const normalizedKey = normalizeText(phraseKey);
    const normalizedEn = normalizeText(item.en);

    if (normalizedInput.includes(normalizedKey) && normalizedKey.length > 4) {
      return {
        translation: item.en,
        method: 'exact',
        matchedCount: 1
      };
    }
    if (normalizedInput.includes(normalizedEn) && normalizedEn.length > 4) {
      return {
        translation: item.ar,
        method: 'exact',
        matchedCount: 1
      };
    }
  }

  // --- Step 2: Attempt Word-by-Word local translation ---
  // Detect if text contains mostly Arabic characters
  const arabicRegex = /[\u0600-\u06FF]/;
  const isInputArabic = arabicRegex.test(rawInput);

  const words = rawInput.split(/\s+/);
  const translatedWords: string[] = [];
  let matchedCount = 0;

  for (const w of words) {
    // Strip trailing punctuation from individual words for better dictionary key resolution
    const cleanWord = w.replace(/[؟.,\/#!$%\^&\*;:{}=\-_`~()]/g, "");
    const lowerCleanWord = cleanWord.toLowerCase();

    if (isInputArabic) {
      // Arabic to English
      if (AR_TO_EN_WORDS[cleanWord]) {
        translatedWords.push(AR_TO_EN_WORDS[cleanWord]);
        matchedCount++;
      } else if (AR_TO_EN_WORDS[lowerCleanWord]) {
        translatedWords.push(AR_TO_EN_WORDS[lowerCleanWord]);
        matchedCount++;
      } else {
        // Keep untranslated words unchanged
        translatedWords.push(cleanWord);
      }
    } else {
      // English to Arabic
      if (EN_TO_AR_WORDS[lowerCleanWord]) {
        translatedWords.push(EN_TO_AR_WORDS[lowerCleanWord]);
        matchedCount++;
      } else {
        // Keep untranslated words unchanged
        translatedWords.push(cleanWord);
      }
    }
  }

  if (matchedCount > 0) {
    const joined = translatedWords.join(" ");
    return {
      translation: joined,
      method: 'word-by-word',
      matchedCount
    };
  }

  // --- Step 3: Default transparent fallback if no words matched ---
  return {
    translation: rawInput,
    method: 'none',
    matchedCount: 0
  };
};
