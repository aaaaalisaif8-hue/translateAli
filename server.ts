import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  query, 
  orderBy, 
  limit, 
  getDocs, 
  updateDoc, 
  increment 
} from "firebase/firestore";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// In-Memory / File-based database fallback for visitor logs & user trials
// ensuring 100% operational status even if Cloud Firestore credentials are not yet saved
const DB_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "system_store.json");

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

interface LocalDB {
  logs: any[];
  subscriptions: { [visitorId: string]: any };
}

function loadLocalDB(): LocalDB {
  try {
    if (fs.existsSync(DB_FILE)) {
      return JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
    }
  } catch (err) {
    console.error("Local DB read warning:", err);
  }
  return { logs: [], subscriptions: {} };
}

function saveLocalDB(data: LocalDB) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.error("Local DB write error:", err);
  }
}

let systemDB = loadLocalDB();

// --- FireStore Config & Active State ---
let db: any = null;
let useFirestore = false;

try {
  const configPath = path.join(process.cwd(), "firebase-applet-config.json");
  if (fs.existsSync(configPath)) {
    const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf-8"));
    const firebaseApp = initializeApp(firebaseConfig);
    db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
    useFirestore = true;
    console.log("🔥 Connected to Firebase Firestore successfully! ID:", firebaseConfig.firestoreDatabaseId);
  }
} catch (err) {
  console.warn("⚠️ Firebase integration fallback used due to initialization error:", err);
}

// --- API Endpoints ---

// 1. Translation Endpoint - High Accuracy & High Speed
app.post("/api/translate", async (req, res) => {
  const { text, sourceLang, targetLang, customApiKey, model, visitorId } = req.body;

  if (!text) {
    return res.status(400).json({ error: "النص مطلوب للترجمة / Text is required." });
  }

  // Determine which key to use: prioritizes user's custom key, falls back to environment key
  const activeApiKey = (customApiKey && customApiKey.trim().length > 10) 
    ? customApiKey 
    : process.env.GEMINI_API_KEY;

  if (!activeApiKey) {
    return res.status(401).json({
      error: "no_api_key",
      message: "لم يتم العثور على مفتاح API. يرجى إدخال مفتاح Gemini الخاص بك في الإعدادات للاستخدام المجاني أو المدفوع.",
      messageEn: "Gemini API key not found. Please paste your custom Gemini API key in Settings to translate."
    });
  }

  const modelToUse = model || "gemini-3.5-flash";

  try {
    // Standard initialization structure
    const ai = new GoogleGenAI({
      apiKey: activeApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });

    const sourceLabel = sourceLang === "auto" ? "the automatically detected language" : sourceLang;
    
    // System instructions for extreme speed and pinpoint accuracy
    const prompt = `You are a professional, high-speed, real-time translator.
Translate the following query from ${sourceLabel} to ${targetLang}.

Strict execution constraints:
1. Return ONLY the translation itself with no introductions, commentaries, meta-notes, or quotes.
2. Maintain natural phrasing, correct grammar, and structural integrity.
3. Keep emojis, technical terms, and punctuation exactly as they are.
4. If the words are already perfectly in the target language, return them untouched.

Input Text:
"""
${text}
"""`;

    const response = await ai.models.generateContent({
      model: modelToUse,
      contents: prompt,
      config: {
        temperature: 0.1, // Low temperature means deterministic, fast, highly accurate translations
      }
    });

    const translatedText = response.text || "";

    // Log the event securely
    if (visitorId) {
      logActivity(visitorId, "translation", {
        languagePair: `${sourceLang} ➔ ${targetLang}`,
        characterCount: text.length
      }, req.headers["user-agent"] || "");
    }

    return res.json({ translatedText: translatedText.trim() });

  } catch (error: any) {
    console.error("Translation processing failure:", error);
    return res.status(500).json({
      error: error.message || "Failed to process representation",
      message: "فشلت عملية الترجمة. يرجى مراجعة صلاحية مفتاح الـ API والاتصال بالشبكة.",
      messageEn: "Translation failed. Check key validity & connection."
    });
  }
});

// 1.5. Audio Transcription and Translation Endpoint
app.post("/api/transcribe-audio", async (req, res) => {
  const { audioData, mimeType, sourceLang, targetLang, customApiKey, model, visitorId } = req.body;

  if (!audioData) {
    return res.status(400).json({ error: "الملف الصوتي مطلوب للنسخ والترجمة / Audio data is required." });
  }

  // Determine which key to use
  const activeApiKey = (customApiKey && customApiKey.trim().length > 10) 
    ? customApiKey 
    : process.env.GEMINI_API_KEY;

  if (!activeApiKey) {
    return res.status(401).json({
      error: "no_api_key",
      message: "لم يتم العثور على مفتاح API. يرجى إدخال مفتاح Gemini الخاص بك في الإعدادات للاستخدام المجاني أو المدفوع.",
      messageEn: "Gemini API key not found. Please paste your custom Gemini API key in Settings to translate."
    });
  }

  const modelToUse = model || "gemini-3.5-flash";

  try {
    const ai = new GoogleGenAI({
      apiKey: activeApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });

    const targetLabel = targetLang || "English";

    const systemInstruction = `You are a professional audio transcriber and translator.
Task:
1. Transcribe the spoken audio with extreme accuracy in its original spoken language. Do not summarize or paraphrase.
2. Translate the transcription to the target language: "${targetLabel}".

You must return the response as a JSON object matching the defined schema:
- transcription: The transcription in the original language.
- translation: The translation in the target language.`;

    const response = await ai.models.generateContent({
      model: modelToUse,
      contents: [
        {
          inlineData: {
            mimeType: mimeType || "audio/mp3",
            data: audioData,
          },
        },
        `Please transcribe this audio and translate it to ${targetLabel}.`
      ],
      config: {
        systemInstruction,
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transcription: { type: Type.STRING },
            translation: { type: Type.STRING }
          },
          required: ["transcription", "translation"]
        }
      }
    });

    const bodyText = response.text || "{}";
    let result = { transcription: "", translation: "" };
    try {
      result = JSON.parse(bodyText);
    } catch (parseErr) {
      console.error("JSON parse failed on Gemini response:", bodyText);
      result = { transcription: bodyText, translation: bodyText };
    }

    // Log the event securely
    if (visitorId) {
      logActivity(visitorId, "audio_transcribe", {
        languagePair: `${sourceLang || 'auto'} ➔ ${targetLang}`,
        audioMime: mimeType || "audio/mp3"
      }, req.headers["user-agent"] || "");
    }

    return res.json(result);

  } catch (error: any) {
    console.error("Audio transcription processing failure:", error);
    return res.status(500).json({
      error: error.message || "Failed to process audio",
      message: "فشلت عملية معالجة ونسخ الملف الصوتي. يرجى التأكد من أن الملف سليم وأن مفتاح الـ API صالح.",
      messageEn: "Audio processing failed. Check file integrity & API key validity."
    });
  }
});

// Helper to log logs
function logActivity(visitorId: string, eventType: string, meta: any = {}, userAgent: string = "") {
  try {
    const timestamp = new Date().toISOString();
    const logItem = {
      id: "log_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7),
      visitorId,
      eventType,
      timestamp,
      userAgent,
      ...meta
    };
    
    systemDB.logs.unshift(logItem);
    // Limit to 2000 logs to optimize storage
    if (systemDB.logs.length > 2000) {
      systemDB.logs = systemDB.logs.slice(0, 2000);
    }
    saveLocalDB(systemDB);

    // Sync in background to firestore if active
    if (useFirestore) {
      setDoc(doc(db, "visitor_logs", logItem.id), {
        visitorId,
        eventType,
        timestamp,
        userAgent,
        ...meta
      }).catch(err => console.error("Firestore log sync error:", err));
    }
  } catch (err) {
    console.error("Log write failure:", err);
  }
}

// 2. Track & Add Logs from client
app.post("/api/logs/add", (req, res) => {
  const { visitorId, eventType, languagePair, characterCount } = req.body;
  if (!visitorId || !eventType) {
    return res.status(400).json({ error: "Missing identity params" });
  }

  logActivity(visitorId, eventType, {
    languagePair,
    characterCount
  }, req.headers["user-agent"] || "");

  res.json({ success: true });
});

// 3. User Trial / Free Access and Visitor Counter check
app.get("/api/visitor-count", async (req, res) => {
  try {
    let count = Object.keys(systemDB.subscriptions || {}).length || 1;
    if (useFirestore) {
      const totalDoc = await getDoc(doc(db, "counters", "totals"));
      if (totalDoc.exists() && totalDoc.data().userCount) {
        count = totalDoc.data().userCount;
      }
    }
    res.json({ totalUsers: count });
  } catch (err) {
    res.json({ totalUsers: Math.max(1, Object.keys(systemDB.subscriptions || {}).length) });
  }
});

app.post("/api/subscription/status", async (req, res) => {
  const { visitorId } = req.body;
  if (!visitorId) {
    return res.status(400).json({ error: "Missing identity token" });
  }

  const now = new Date();
  let sub = systemDB.subscriptions[visitorId];

  if (useFirestore) {
    try {
      const subDocRef = doc(db, "user_subscriptions", visitorId);
      const subDoc = await getDoc(subDocRef);
      if (subDoc.exists()) {
        sub = subDoc.data();
        // sync to local
        systemDB.subscriptions[visitorId] = sub;
      } else {
        // Register in firestore
        sub = {
          visitorId,
          firstVisitedAt: now.toISOString(),
          paymentStatus: "trialing",
          paidUntil: ""
        };
        await setDoc(subDocRef, sub);
        
        // Increment global totals atomically
        await setDoc(doc(db, "counters", "totals"), { userCount: increment(1) }, { merge: true });
        
        // sync to local
        systemDB.subscriptions[visitorId] = sub;
        logActivity(visitorId, "visit", { note: "First visit registered on system" }, req.headers["user-agent"] || "");
      }
    } catch (fsErr) {
      console.error("Firestore subscription get failed, using local fallback:", fsErr);
    }
  }

  if (!sub) {
    // Register visitor with permanent active free trial on first arrival
    sub = {
      visitorId,
      firstVisitedAt: now.toISOString(),
      paymentStatus: "trialing",
      paidUntil: ""
    };
    systemDB.subscriptions[visitorId] = sub;
    saveLocalDB(systemDB);
    logActivity(visitorId, "visit", { note: "First visit registered on system" }, req.headers["user-agent"] || "");
  }

  // Calculate days for UI display (as a fun statistic of being a user)
  const trialStart = new Date(sub.firstVisitedAt);
  const diffTime = Math.abs(now.getTime() - trialStart.getTime());
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  
  // Now completely free with unlimited remaining trial days
  const remainingDays = 9999; 

  let totalUsers = Object.keys(systemDB.subscriptions || {}).length;
  if (useFirestore) {
    try {
      const totalDoc = await getDoc(doc(db, "counters", "totals"));
      if (totalDoc.exists() && totalDoc.data().userCount) {
        totalUsers = totalDoc.data().userCount;
      }
    } catch (err) {}
  }

  return res.json({
    ...sub,
    paymentStatus: "trialing", // remains active
    remainingDays,
    daysSinceStart: diffDays,
    totalUsers
  });
});

// 4. Simulate payment activation ($3 global simulated gateway)
app.post("/api/subscription/simulate-payment", async (req, res) => {
  const { visitorId, months } = req.body;
  if (!visitorId) {
    return res.status(400).json({ error: "No identity provided" });
  }

  let sub = systemDB.subscriptions[visitorId];
  if (useFirestore) {
    try {
      const subDoc = await getDoc(doc(db, "user_subscriptions", visitorId));
      if (subDoc.exists()) {
        sub = subDoc.data();
      }
    } catch (err) {}
  }

  if (!sub) {
    sub = {
      visitorId,
      firstVisitedAt: new Date().toISOString(),
      paymentStatus: "trialing",
    };
  }

  const durationMonths = months || 1;
  const expiryDate = new Date();
  expiryDate.setMonth(expiryDate.getMonth() + durationMonths);

  sub.paymentStatus = "paid";
  sub.paidUntil = expiryDate.toISOString();

  systemDB.subscriptions[visitorId] = sub;
  saveLocalDB(systemDB);

  if (useFirestore) {
    try {
      await setDoc(doc(db, "user_subscriptions", visitorId), sub);
    } catch (err) {
      console.error("Firestore subscription payment save failed:", err);
    }
  }

  logActivity(visitorId, "payment_simulate", {
    note: `Simulated $3 USD payment gateway completed for ${durationMonths} month(s)`,
    amount: `${durationMonths * 3} USD`
  }, req.headers["user-agent"] || "");

  return res.json({
    success: true,
    data: sub,
    message: "تم تفعيل الاشتراك المدفوع بنجاح بمبلغ 3$ شهرياً!",
    messageEn: "Premium access successfully activated for $3/month!"
  });
});

// 5. Admin Logs Lookup for alisaifaldeen12@gmail.com
app.post("/api/admin/logs", async (req, res) => {
  const { email, pinCode } = req.body;

  // Let the admin login if email matches alisaifaldeen12@gmail.com
  const formattedEmail = email ? email.trim().toLowerCase() : "";
  if (formattedEmail !== "alisaifaldeen12@gmail.com") {
    return res.status(403).json({ error: "غير مصرح لك بالدخول / Unauthorized access." });
  }

  let logsToShow = systemDB.logs;
  let activeUsersCount = Object.keys(systemDB.subscriptions).length;

  if (useFirestore) {
    try {
      // Fetch latest 100 logs from firestore
      const logsQuery = query(collection(db, "visitor_logs"), orderBy("timestamp", "desc"), limit(100));
      const querySnapshot = await getDocs(logsQuery);
      const fsLogs: any[] = [];
      querySnapshot.forEach((doc) => {
        fsLogs.push({ id: doc.id, ...doc.data() });
      });
      if (fsLogs.length > 0) {
        logsToShow = fsLogs;
      }

      // Fetch correct subscriber count fromTotals
      const totalDoc = await getDoc(doc(db, "counters", "totals"));
      if (totalDoc.exists() && totalDoc.data().userCount) {
        activeUsersCount = totalDoc.data().userCount;
      }
    } catch (fsLogsErr) {
      console.error("Firestore logs retrieval failed, fallback to local:", fsLogsErr);
    }
  }

  return res.json({
    success: true,
    logs: logsToShow,
    subscriberCount: activeUsersCount,
    activePaidCount: Object.values(systemDB.subscriptions).filter((s: any) => s.paymentStatus === "paid").length
  });
});

// Handle Vite middleware setup
async function start() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`VoiceTranslate Pro custom backend listening on http://0.0.0.0:${PORT}`);
  });
}

start();
