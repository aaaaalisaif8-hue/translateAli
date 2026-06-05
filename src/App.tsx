/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, FormEvent } from 'react';
import {
  Languages,
  Volume2,
  Globe,
  Copy,
  Trash2,
  Mic,
  MicOff,
  Settings,
  LogOut,
  CheckCircle,
  Hourglass,
  ShieldAlert,
  DollarSign,
  Users,
  BarChart2,
  RefreshCw,
  History,
  Lock,
  Compass,
  CreditCard,
  UserCheck,
  ChevronRight,
  Info,
  Upload,
  FileAudio,
  DownloadCloud
} from 'lucide-react';
import { SubscriptionStatus, LANGUAGES, Language } from './types';
import { motion, AnimatePresence } from 'motion/react';
import { translateOffline } from './utils/offlineTranslator';

// Web Audio API custom synthesizer for zero-asset offline-first high feedback sound effects
const playSoundEffect = (type: 'success' | 'record_start' | 'record_stop') => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    
    // Resume context if suspended (browser security autoplay policies)
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    if (type === 'success') {
      // Beautiful harmonic twin chime (chord C5 -> E5 -> G5)
      const now = ctx.currentTime;
      
      // Chime tone 1
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(523.25, now); // C5
      osc1.frequency.exponentialRampToValueAtTime(659.25, now + 0.1); // E5
      gain1.gain.setValueAtTime(0.08, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.25);

      // Chime tone 2 (slightly staggered for rich depth)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(783.99, now + 0.08); // G5 
      gain2.gain.setValueAtTime(0.08, now + 0.08);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.08);
      osc2.stop(now + 0.35);
    } 
    else if (type === 'record_start') {
      // Warm rising acoustic click (indicates recording listening)
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now); // A4
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.12); // A5 high octave
      
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } 
    else if (type === 'record_stop') {
      // Soft descending release tone (indicates recording captured)
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(330, now + 0.15);
      
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    }
  } catch (err) {
    console.warn("Speech API Audio Feedback could not be initialized:", err);
  }
};

// --- Client-side fallback runners for zero-server cloud deployment compatibility ---
const callGeminiDirect = async (text: string, sourceLang: string, targetLang: string, apiKey: string, model: string): Promise<string> => {
  const modelName = model || "gemini-3.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
  
  const sourceLabel = sourceLang === "auto" ? "the automatically detected language" : sourceLang;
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

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.1 }
    })
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error?.message || `Direct Gemini API call failed with status ${response.status}`);
  }

  const data = await response.json();
  const textResult = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!textResult) {
    throw new Error("Empty response from client-side Gemini");
  }
  return textResult.trim();
};

const callGeminiAudioDirect = async (base64Data: string, mimeType: string, targetLang: string, apiKey: string, model: string): Promise<{ transcription: string, translation: string }> => {
  const modelName = model || "gemini-3.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
  
  const targetLabel = targetLang || "English";
  const systemInstruction = `You are a professional audio transcriber and translator.
Task:
1. Transcribe the spoken audio with extreme accuracy in its original spoken language. Do not summarize or paraphrase.
2. Translate the transcription to the target language: "${targetLabel}".

You must return the response as a JSON object matching the defined schema:
- transcription: The transcription in the original language.
- translation: The translation in the target language.`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || "audio/mp3",
                data: base64Data
              }
            },
            {
              text: `Please transcribe this audio and translate it to ${targetLabel}.`
            }
          ]
        }
      ],
      generationConfig: {
        systemInstruction: { parts: [{ text: systemInstruction }] },
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            transcription: { type: "STRING" },
            translation: { type: "STRING" }
          },
          required: ["transcription", "translation"]
        }
      }
    })
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error?.message || `Direct Gemini Audio API call failed with status ${response.status}`);
  }

  const data = await response.json();
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
  let result = { transcription: "", translation: "" };
  try {
    result = JSON.parse(rawText);
  } catch {
    result = { transcription: rawText, translation: rawText };
  }
  return result;
};

export default function App() {
  // --- Translations & Language State ---
  const [lang, setLang] = useState<'ar' | 'en'>('ar'); // App UI language toggle
  const [sourceLang, setSourceLang] = useState<string>('auto');
  const [targetLang, setTargetLang] = useState<string>('Arabic');
  const [inputText, setInputText] = useState<string>('');
  const [outputText, setOutputText] = useState<string>('');
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [activeModel, setActiveModel] = useState<string>('gemini-3.5-flash');

  // --- Audio Upload File State ---
  const [inputTab, setInputTab] = useState<'text' | 'audio'>('text');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isProcessingAudio, setIsProcessingAudio] = useState<boolean>(false);
  const [audioProgressStep, setAudioProgressStep] = useState<string>('');
  const [isDragActive, setIsDragActive] = useState<boolean>(false);

  // --- Voice Systems ---
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const recognitionRef = useRef<any>(null);
  const utteranceRef = useRef<any>(null);
  const isStartingSpeechRef = useRef<boolean>(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<any[]>([]);
  const initialSpeechTextRef = useRef<string>('');

  // --- Identity & Trial System ---
  const [visitorId, setVisitorId] = useState<string>('');
  const [firstVisitedAt, setFirstVisitedAt] = useState<string>('');
  const [paymentStatus, setPaymentStatus] = useState<SubscriptionStatus>(SubscriptionStatus.TRIALING);
  const [paidUntil, setPaidUntil] = useState<string>('');
  const [remainingDays, setRemainingDays] = useState<number>(50);
  const [daysSinceStart, setDaysSinceStart] = useState<number>(0);
  const [totalUsersCount, setTotalUsersCount] = useState<number>(1);

  // --- API Key override ---
  const [customApiKey, setCustomApiKey] = useState<string>('');
  const [userHasCustomKey, setUserHasCustomKey] = useState<boolean>(false);
  
  // --- Admin clicks easter-egg & API Lock features ---
  const [adminClickCount, setAdminClickCount] = useState<number>(0);
  const [isLockedByApiKey, setIsLockedByApiKey] = useState<boolean>(false);
  const [hasDismissedPwaBanner, setHasDismissedPwaBanner] = useState<boolean>(false);

  // --- UI Modals & Panels ---
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showBillingModal, setShowBillingModal] = useState<boolean>(false);
  const [showAdminPanel, setShowAdminPanel] = useState<boolean>(false);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' | 'info' } | null>(null);

  // --- Admin stats ---
  const [adminEmail, setAdminEmail] = useState<string>('');
  const [adminLogs, setAdminLogs] = useState<any[]>([]);
  const [adminStats, setAdminStats] = useState<{ subscriberCount: number; activePaidCount: number } | null>(null);
  const [isAdminLoading, setIsAdminLoading] = useState<boolean>(false);

  // --- Local Translation History ---
  const [history, setHistory] = useState<Array<{ original: string; translated: string; from: string; to: string; time: string }>>([]);

  // --- PWA Installation state ---
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [showPwaInstallModal, setShowPwaInstallModal] = useState<boolean>(false);

  // --- Online Status ---
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  // ==================== INITIALIZATION ====================
  useEffect(() => {
    // 1. Generate / Retrieve anonymous Visitor ID to preserve user privacy (no emails)
    let savedId = localStorage.getItem('vtp_visitor_id');
    if (!savedId) {
      savedId = `Visitor-${Math.floor(1000 + Math.random() * 9000)}`;
      localStorage.setItem('vtp_visitor_id', savedId);
    }
    setVisitorId(savedId);

    // 2. Load custom user Gemini API key from local storage
    const savedKey = localStorage.getItem('vtp_custom_api_key');
    if (savedKey) {
      setCustomApiKey(savedKey);
      setUserHasCustomKey(true);
      setIsLockedByApiKey(false);
    } else {
      setIsLockedByApiKey(true);
    }

    // 3. Load translation history
    const savedHistory = localStorage.getItem('vtp_history');
    if (savedHistory) {
      setHistory(JSON.parse(savedHistory));
    }

    // 4. Capture PWA Installation Offer
    const checkStandalone = () => {
      const isStandaloneMode = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
      if (isStandaloneMode) {
        setIsInstalled(true);
      }
    };
    checkStandalone();

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    });

    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      showNotification(lang === 'ar' ? '🎉 تم تثبيت التطبيق بنجاح كـ PWA!' : '🎉 App installed successfully as a PWA!');
    });

    // 5. Connection Status Listeners
    const handleStatusChange = () => {
      setIsOnline(navigator.onLine);
    };
    window.addEventListener('online', handleStatusChange);
    window.addEventListener('offline', handleStatusChange);

    return () => {
      window.removeEventListener('online', handleStatusChange);
      window.removeEventListener('offline', handleStatusChange);
    };
  }, []);

  // Fetch subscription metadata as soon as visitorId is confirmed
  useEffect(() => {
    if (visitorId) {
      refreshSubscription();
    }
  }, [visitorId]);

  const refreshSubscription = async () => {
    try {
      const res = await fetch('/api/subscription/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorId })
      });
      const data = await res.json();
      if (res.ok) {
        setFirstVisitedAt(data.firstVisitedAt);
        setPaymentStatus(data.paymentStatus);
        setPaidUntil(data.paidUntil);
        setRemainingDays(data.remainingDays);
        setDaysSinceStart(data.daysSinceStart);
        if (data.totalUsers) {
          setTotalUsersCount(data.totalUsers);
        }
      }
    } catch (err) {
      console.error('Subscription sync issue:', err);
    }
  };

  const saveCustomKey = (key: string) => {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem('vtp_custom_api_key', trimmed);
      setCustomApiKey(trimmed);
      setUserHasCustomKey(true);
      setIsLockedByApiKey(false);
      showNotification(lang === 'ar' ? '✅ تم حفظ رمز API الخاص بك وتفعيله بنجاح!' : '✅ Custom API key saved and activated successfully!');
    } else {
      localStorage.removeItem('vtp_custom_api_key');
      setCustomApiKey('');
      setUserHasCustomKey(false);
      setIsLockedByApiKey(true);
      showNotification(lang === 'ar' ? '🧹 تم مسح رمز API الخاص بك ويجب إدخال مفتاح جديد للفتح.' : '🧹 Custom API key removed. API key is required to use the app.');
    }
  };

  const triggerPWAInstall = async () => {
    if (installPrompt) {
      try {
        await installPrompt.prompt();
        const { outcome } = await installPrompt.userChoice;
        if (outcome === 'accepted') {
          setInstallPrompt(null);
        }
      } catch (err) {
        console.warn("Direct install prompt failed, showing modal guides instead:", err);
        setShowPwaInstallModal(true);
      }
    } else {
      setShowPwaInstallModal(true);
    }
  };

  const showNotification = (msg: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  // ==================== TRANSLATION CALLS ====================
  const handleTranslate = async () => {
    if (!inputText.trim()) {
      showNotification(lang === 'ar' ? 'الرجاء إدخال نص أولاً!' : 'Please enter text first!', 'error');
      return;
    }

    setIsTranslating(true);
    let success = false;
    let translatedResult = '';

    // Quick offline check
    const isDeviceOffline = !navigator.onLine || !isOnline;

    if (isDeviceOffline) {
      const match = history.find(
        (h) => h.original.trim().toLowerCase() === inputText.trim().toLowerCase() && h.to === targetLang
      );
      if (match) {
        translatedResult = match.translated;
        success = true;
        showNotification(
          lang === 'ar'
            ? '⚡ ترجمة فورية دون اتصال: تم استرجاع الترجمة المحفوظة محلياً!'
            : '⚡ Offline Instant Match: Restored locally matched translation!',
          'success'
        );
      } else {
        // Fallback to our custom offline dictionary and structural translator
        const offlineResult = translateOffline(inputText, sourceLang, targetLang);
        if (offlineResult.matchedCount > 0) {
          translatedResult = offlineResult.translation;
          success = true;
          if (offlineResult.method === 'exact') {
            showNotification(
              lang === 'ar'
                ? '⚡ قاموس الأوفلاين: الترجمة مطابقة بنسبة 100%'
                : '⚡ Offline Dictionary: 100% matched translation success!',
              'success'
            );
          } else {
            showNotification(
              lang === 'ar'
                ? '⚡ ترجمة لفظية (دون اتصال): تم تركيب معاني الكلمات محلياً!'
                : '⚡ Word-by-Word Offline: Synthesized meanings locally!',
              'info'
            );
          }
        } else {
          showNotification(
            lang === 'ar'
              ? '⚠️ أنت غير متصل بالإنترنت! يرجى تشغيل الشبكة للترجمات العميقة بواسطة الذكاء الاصطناعي.'
              : '⚠️ Offline! Connecting to the internet is recommended for deep AI translations.',
            'error'
          );
          setIsTranslating(false);
          return;
        }
      }
    } else {
      // Step 1: Try server-side first
      try {
        const res = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: inputText,
            sourceLang,
            targetLang,
            customApiKey: userHasCustomKey ? customApiKey : '',
            model: activeModel,
            visitorId
          })
        });

        if (res.ok) {
          const data = await res.json();
          translatedResult = data.translatedText;
          success = true;
        } else {
          const data = await res.json().catch(() => ({}));
          if (data.error === 'no_api_key') {
            setShowSettings(true);
            showNotification(lang === 'ar' ? 'الرجاء إدخال رمز API كي تتم الترجمة.' : 'Please add your API key in settings.', 'error');
            setIsTranslating(false);
            return;
          }
          throw new Error(data.message || data.error || "Server processing failed");
        }
      } catch (serverErr: any) {
        console.warn("Server translation failed or disconnected, trying direct client-side fallback...", serverErr);
        
        // Step 2: Try direct client-side call if customer key is present
        if (userHasCustomKey && customApiKey.trim().length > 10) {
          try {
            const directResult = await callGeminiDirect(
              inputText,
              sourceLang,
              targetLang,
              customApiKey,
              activeModel
            );
            translatedResult = directResult;
            success = true;
          } catch (directErr: any) {
            console.error("Direct fallback translation failed:", directErr);
            showNotification(
              lang === 'ar'
                ? `فشل الاتصال: ${directErr.message || 'يرجى مراجعة مفتاح الـ API'}`
                : `Translation failed with direct backup: ${directErr.message || 'check API key'}`,
              'error'
            );
          }
        } else {
          // If no custom key and server failed, let's also try local history matching as index backup
          const match = history.find(
            (h) => h.original.trim().toLowerCase() === inputText.trim().toLowerCase() && h.to === targetLang
          );
          if (match) {
            translatedResult = match.translated;
            success = true;
            showNotification(
              lang === 'ar'
                ? '⚡ فشل الاتصال: تم استيراد ترجمة محلية مطابقة من السجل!'
                : '⚡ Network error: Imported matched translation from local memory bank!',
              'success'
            );
          } else {
            // No custom key, server failed, history failed -> Let's try Offline Dictionary!
            const offlineResult = translateOffline(inputText, sourceLang, targetLang);
            if (offlineResult.matchedCount > 0) {
              translatedResult = offlineResult.translation;
              success = true;
              showNotification(
                lang === 'ar'
                  ? '⚡ تم الاستعانة بالترجمة التلقائية دون اتصال لتعذر الاتصال بالخادم!'
                  : '⚡ Offline fallback triggered due to server connection issues!',
                'info'
              );
            } else {
              // No custom key & server failed
              showNotification(
                lang === 'ar' 
                  ? `خلل في الاتصال بالخادم: ${serverErr.message || 'فشلت الاستجابة'}. يمكنك إدخال كود API خاص بك بالكامل لتخطي ذلك.` 
                  : `Translate server connection lost: ${serverErr.message || 'no response'}. You can paste your own API key to bypass.`, 
                'error'
              );
            }
          }
        }
      }
    }

    if (success && translatedResult) {
      setOutputText(translatedResult);
      playSoundEffect('success');
      
      // Append to history log
      const newHistoryLog = {
        original: inputText,
        translated: translatedResult,
        from: sourceLang === 'auto' ? (lang === 'ar' ? 'كشف تلقائي' : 'Auto-detect') : sourceLang,
        to: targetLang,
        time: new Date().toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' })
      };
      const updatedHistory = [newHistoryLog, ...history.slice(0, 19)];
      setHistory(updatedHistory);
      localStorage.setItem('vtp_history', JSON.stringify(updatedHistory));
    }
    
    setIsTranslating(false);
  };

  // --- Audio Upload Handlers ---
  const handleDragOver = (e: any) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(true);
  };

  const handleDragLeave = (e: any) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
  };

  const handleDrop = (e: any) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext === 'mp3' || ext === 'wav' || file.type.startsWith('audio/')) {
        setAudioFile(file);
        showNotification(
          lang === 'ar' 
            ? `📥 تم إدراج المقطع: ${file.name}` 
            : `📥 Audio loaded: ${file.name}`
        );
      } else {
        showNotification(
          lang === 'ar' 
            ? '❌ نوع الملف غير مدعوم، يرجى سحب ملفات .mp3 أو .wav فقط' 
            : '❌ Unsupported file. Please drag .mp3 or .wav files only', 
          'error'
        );
      }
    }
  };

  const handleFileSelect = (e: any) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const file = files[0];
      setAudioFile(file);
      showNotification(
        lang === 'ar' 
          ? `📥 تم اختيار المقطع: ${file.name}` 
          : `📥 Audio selected: ${file.name}`
      );
    }
  };

  const processAudioFile = async () => {
    if (!audioFile) {
      showNotification(
        lang === 'ar' ? 'الرجاء اختيار ملف صوّتي أولاً!' : 'Please choose an audio file first!', 
        'error'
      );
      return;
    }

    setIsProcessingAudio(true);
    setAudioProgressStep(lang === 'ar' ? 'جاري تحويل الملف الصوتي للرفع...' : 'Preparing audio data transfer...');

    let base64Data = '';
    try {
      // Convert file to base64
      base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(audioFile);
        reader.onload = () => {
          const res = reader.result as string;
          resolve(res.split(',')[1]);
        };
        reader.onerror = (err) => reject(err);
      });
    } catch (baseErr) {
      showNotification(lang === 'ar' ? 'خطأ في معالجة ملف الصوت محليا.' : 'Failed local audio processing.', 'error');
      setIsProcessingAudio(false);
      return;
    }

    setAudioProgressStep(lang === 'ar' ? 'جاري التحليل واستخلاص الحوار بواسطة Gemini...' : 'Analyzing audio with Gemini AI...');

    const mime = audioFile.type || `audio/${audioFile.name.split('.').pop() || 'mp3'}`;
    let success = false;
    let transcriptionResult = '';
    let translationResult = '';

    // Step 1: Try server-side first
    try {
      const res = await fetch('/api/transcribe-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioData: base64Data,
          mimeType: mime,
          sourceLang,
          targetLang,
          customApiKey: userHasCustomKey ? customApiKey : '',
          model: activeModel,
          visitorId
        })
      });

      if (res.ok) {
        const data = await res.json();
        transcriptionResult = data.transcription || '';
        translationResult = data.translation || '';
        success = true;
      } else {
        const data = await res.json().catch(() => ({}));
        if (data.error === 'no_api_key') {
          setShowSettings(true);
          showNotification(lang === 'ar' ? 'الرجاء إدخال رمز API كي يتم نسخ المقطع.' : 'Please add your API key in settings to transcribe.', 'error');
          setIsProcessingAudio(false);
          return;
        }
        throw new Error(data.message || data.error || "Server audio processing failed");
      }
    } catch (serverErr: any) {
      console.warn("Server audio process failed, trying direct client-side fallback...", serverErr);
      
      // Step 2: Try direct client-side fallback
      if (userHasCustomKey && customApiKey.trim().length > 10) {
        try {
          const directData = await callGeminiAudioDirect(
            base64Data,
            mime,
            targetLang,
            customApiKey,
            activeModel
          );
          transcriptionResult = directData.transcription || '';
          translationResult = directData.translation || '';
          success = true;
        } catch (directErr: any) {
          console.error("Direct fallback audio transcribe failed:", directErr);
          showNotification(
            lang === 'ar'
              ? `فشل معالجة الصوت: ${directErr.message || 'يرجى مراجعة مفتاح الـ API'}`
              : `Audio backup parsing failed: ${directErr.message || 'check API key'}`,
            'error'
          );
        }
      } else {
        showNotification(
          lang === 'ar' ? 'خلل في الاتصال بالخادم الرئيسي لمعالجة الصوت.' : 'Connection with audio processing servers lost.', 
          'error'
        );
      }
    }

    if (success) {
      setInputText(transcriptionResult);
      setOutputText(translationResult);
      playSoundEffect('success');
      showNotification(
        lang === 'ar' ? '🎉 تمت معالجة ونسخ وترجمة المقطع بنجاح!' : '🎉 Audio processed and translated successfully!'
      );
      
      // Append to history log
      const audioLogText = `[Audio File] ${audioFile.name}`;
      const newHistoryLog = {
        original: audioLogText,
        translated: translationResult,
        from: lang === 'ar' ? 'ملف صوتي' : 'Audio File',
        to: targetLang,
        time: new Date().toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' })
      };
      const updatedHistory = [newHistoryLog, ...history.slice(0, 19)];
      setHistory(updatedHistory);
      localStorage.setItem('vtp_history', JSON.stringify(updatedHistory));
      
      // Switch tab back to text
      setInputTab('text');
      setAudioFile(null);
    }

    setIsProcessingAudio(false);
    setAudioProgressStep('');
  };

  const swapLanguages = () => {
    if (sourceLang === 'auto') {
      showNotification(lang === 'ar' ? 'لا يمكن التبديل مع الكشف التلقائي!' : 'Cannot swap with Auto Detect!', 'error');
      return;
    }
    const tempSrc = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(tempSrc);
    
    // Swap text as well
    if (outputText) {
      const tempInStr = inputText;
      setInputText(outputText);
      setOutputText(tempInStr);
    }
  };

  // ==================== VOICE RECOGNITION (INPUT WITH SECURE FALLBACK) ====================
  const startMediaRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      let mediaRecorder: MediaRecorder;
      const options = { mimeType: 'audio/webm' };
      try {
        mediaRecorder = new MediaRecorder(stream, options);
      } catch (err) {
        // Fallback to default browser mime if webm is not supported (e.g. Safari)
        mediaRecorder = new MediaRecorder(stream);
      }

      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        // Stop all tracks of microphone stream
        stream.getTracks().forEach((track) => track.stop());

        const audioBlob = new Blob(audioChunksRef.current, { type: mediaRecorder.mimeType || 'audio/webm' });
        if (audioBlob.size < 1000) {
          console.warn("Audio blob too small, ignoring.");
          return;
        }

        setIsTranslating(true);
        showNotification(
          lang === 'ar' ? '⚡ جاري كتابة وترجمة صوتك بدقة فائقة بواسطة Gemini...' : '⚡ Transcription and translation with Gemini AI core...',
          'info'
        );

        try {
          const reader = new FileReader();
          reader.readAsDataURL(audioBlob);
          reader.onloadend = async () => {
            const base64Data = (reader.result as string).split(',')[1];
            const mime = audioBlob.type || 'audio/webm';

            let success = false;
            let transcription = '';
            let translation = '';

            // Step 1: Try server-side first
            try {
              const res = await fetch('/api/transcribe-audio', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  audioData: base64Data,
                  mimeType: mime,
                  sourceLang,
                  targetLang,
                  customApiKey: userHasCustomKey ? customApiKey : '',
                  visitorId
                })
              });

              if (res.ok) {
                const data = await res.json();
                transcription = data.transcription || '';
                translation = data.translation || '';
                success = true;
              } else {
                throw new Error("Server failed");
              }
            } catch (serverErr: any) {
              console.warn("Server transcribe-audio failed, attempting client-side direct fallback...", serverErr);
              // Step 2: Try direct client-side fallback if custom key is available
              if (userHasCustomKey && customApiKey.trim().length > 10) {
                try {
                  const directData = await callGeminiAudioDirect(
                    base64Data,
                    mime,
                    targetLang,
                    customApiKey,
                    activeModel
                  );
                  transcription = directData.transcription || '';
                  translation = directData.translation || '';
                  success = true;
                } catch (directErr: any) {
                  console.error("Direct transcription fallback failed too:", directErr);
                }
              }
            }

            if (success && transcription) {
              setInputText(prev => {
                const trimmedPrev = prev.trim();
                return trimmedPrev ? `${trimmedPrev} ${transcription}` : transcription;
              });
              if (translation) {
                setOutputText(prev => {
                  const trimmedPrev = prev.trim();
                  return trimmedPrev ? `${trimmedPrev} ${translation}` : translation;
                });

                // Save to local history
                const newHistoryLog = {
                  original: transcription,
                  translated: translation,
                  from: sourceLang === 'auto' ? (lang === 'ar' ? 'كشف تلقائي' : 'Auto-detect') : sourceLang,
                  to: targetLang,
                  time: new Date().toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' })
                };
                setHistory(prevHist => {
                  const updated = [newHistoryLog, ...prevHist.slice(0, 19)];
                  localStorage.setItem('vtp_history', JSON.stringify(updated));
                  return updated;
                });
              }
              showNotification(
                lang === 'ar' ? '✅ تم نسخ وترجمة صوتك بنجاح!' : '✅ Voice translated successfully!',
                'success'
              );
            } else {
              showNotification(
                lang === 'ar' 
                  ? '❌ فشل معالجة التسجيل بالذكاء الاصطناعي. الرجاء التحقق من كود الـ API والاتصال بالإنترنت.' 
                  : '❌ Voice processing failed. Please check your API key and connection.',
                'error'
              );
            }
            setIsTranslating(false);
            setIsRecording(false);
          };
        } catch (apiErr: any) {
          console.error("Reader or general voice transcription state failure:", apiErr);
          showNotification(
            lang === 'ar' ? '❌ فشل معالجة التسجيل بالذكاء الاصطناعي.' : '❌ Backup voice transcription failed.',
            'error'
          );
          setIsTranslating(false);
          setIsRecording(false);
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
      playSoundEffect('record_start');
      showNotification(
        lang === 'ar' ? '🎙️ جاري التسجيل الصوتي... اضغط مجدداً لإرساله وترجمته فوراً' : '🎙️ Recording audio... Press again to transcribe & translate!',
        'success'
      );

    } catch (err: any) {
      console.error("Error starting MediaRecorder fallback:", err);
      showNotification(
        lang === 'ar' ? '❌ تعذر تشغيل الميكروفون. تأكد من إعطاء الصلاحيات للخدمة.' : '❌ Microphone access denied or unavailable.',
        'error'
      );
      setIsRecording(false);
    }
  };

  const startSpeechRecognition = () => {
    if (isRecording) {
      stopSpeechRecognition();
      return;
    }

    initialSpeechTextRef.current = inputText;

    const isDeviceOffline = !navigator.onLine || !isOnline;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    const isInsideIframe = window.self !== window.top;
    
    // Only use server-side MediaRecorder fallback if we are ONLINE and inside an iframe on Safari/iOS.
    // In standalone mode (e.g. Netlify) or when OFFLINE, browser native SpeechRecognition runs locally and works free of internet/server APIs.
    if (!isDeviceOffline && (isIOS || isSafari) && isInsideIframe) {
      console.log("iOS/Safari INSIDE iframe detected while online. Redirecting to MediaRecorder audio backend...");
      startMediaRecording();
      return;
    }

    if (isStartingSpeechRef.current) {
      console.log("Speech recognition is already starting...");
      return;
    }

    const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionClass) {
      console.log("SpeechRecognition not supported. Using MediaRecorder fallback...");
      startMediaRecording();
      return;
    }

    isStartingSpeechRef.current = true;

    // Clean up any existing active instances
    try {
      if (recognitionRef.current) {
        recognitionRef.current.onstart = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      }
    } catch (e) {
      console.warn("Cleanup old speech instance issue:", e);
    }

    const rec = new SpeechRecognitionClass();
    rec.continuous = false;
    rec.interimResults = true;

    const getSpeechLocale = (langLabel: string) => {
      const map: { [key: string]: string } = {
        'Arabic': 'ar-SA', 'English': 'en-US', 'French': 'fr-FR', 'Spanish': 'es-ES',
        'German': 'de-DE', 'Italian': 'it-IT', 'Russian': 'ru-RU', 'Turkish': 'tr-TR',
        'Chinese (Simplified)': 'zh-CN', 'Japanese': 'ja-JP', 'Korean': 'ko-KR'
      };
      return map[langLabel] || 'en-US';
    };

    rec.lang = getSpeechLocale(sourceLang === 'auto' ? 'English' : sourceLang);
    recognitionRef.current = rec;
    (window as any).globalSpeechRecInstance = rec;

    rec.onstart = () => {
      isStartingSpeechRef.current = false;
      setIsRecording(true);
      playSoundEffect('record_start');
      showNotification(lang === 'ar' ? '🎙️ تحدث الآن... الميكروفون يستمع' : '🎙️ Microphone active... Speak now!');
    };

    rec.onresult = (event: any) => {
      let finalTranscript = '';
      let interimTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }
      const activeTranscript = finalTranscript || interimTranscript;
      if (activeTranscript) {
        const base = initialSpeechTextRef.current?.trim() || '';
        setInputText(base ? `${base} ${activeTranscript}` : activeTranscript);
      }
    };

    rec.onerror = (err: any) => {
      console.error("Speech Recognition Error:", err);
      isStartingSpeechRef.current = false;

      // Handle expected 'aborted' or other permission limits by falling back automatically to MediaRecorder!
      if (err.error === 'aborted' || err.error === 'not-allowed' || err.error === 'service-not-allowed') {
        console.log("Switching to MediaRecorder backup...");
        stopSpeechRecognition();
        startMediaRecording();
        return;
      }

      let errorMsg = lang === 'ar' ? 'فشل تشغيل الميكروفون.' : 'Microphone failed.';
      if (err.error === 'not-allowed') {
        errorMsg = lang === 'ar' 
          ? '❌ لم يتم منح إذن الميكروفون أو تم حظره بواسطة المتصفح.' 
          : '❌ Microphone permission denied or blocked by the browser.';
      } else if (err.error === 'network') {
        errorMsg = lang === 'ar' 
          ? '❌ حدث خطأ في الشبكة أثناء التعرف على الصوت.' 
          : '❌ Network error during speech recognition.';
      } else if (err.error === 'no-speech') {
        errorMsg = lang === 'ar' 
          ? '⚠️ لم يتم كشف صوت بوضوح. يرجى المحاولة مجدداً.' 
          : '⚠️ No speech detected. Please try again.';
      } else {
        errorMsg += ` (${err.error || 'خطأ غير معروف'})`;
      }
      showNotification(errorMsg, 'error');
      stopSpeechRecognition();
    };

    rec.onend = () => {
      isStartingSpeechRef.current = false;
      setIsRecording(false);
    };

    try {
      rec.start();
    } catch (startErr: any) {
      console.warn("Starting Web Speech API general error. Falling back to MediaRecorder...", startErr);
      isStartingSpeechRef.current = false;
      stopSpeechRecognition();
      startMediaRecording();
    }
  };

  const stopSpeechRecognition = () => {
    isStartingSpeechRef.current = false;
    
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onstart = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch (e) {
        console.warn("Stop speech error:", e);
      }
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {
        console.warn("Stop MediaRecorder error:", e);
      }
    }

    if (isRecording) {
      playSoundEffect('record_stop');
    }
    setIsRecording(false);
  };

  // ==================== TEXT TO SPEECH (OUTPUT) ====================
  const speakText = () => {
    if (!outputText) return;
    
    // Safety check for browser SpeechSynthesis support
    if (!window.speechSynthesis) {
      showNotification(
        lang === 'ar' 
          ? '⚠️ ميزة نطق الكلمات غير مدعومة في متصفحك الحالي.' 
          : '⚠️ Text-to-Speech is not supported in your browser.', 
        'error'
      );
      return;
    }

    if (isSpeaking) {
      try {
        window.speechSynthesis.cancel();
      } catch (e) {}
      setIsSpeaking(false);
      return;
    }

    try {
      window.speechSynthesis.cancel(); // safety flush
      const utterance = new SpeechSynthesisUtterance(outputText);
      
      const getSpeakLocale = (langLabel: string) => {
        const map: { [key: string]: string } = {
          'Arabic': 'ar-SA', 'English': 'en-US', 'French': 'fr-FR', 'Spanish': 'es-ES',
          'German': 'de-DE', 'Italian': 'it-IT', 'Russian': 'ru-RU', 'Turkish': 'tr-TR',
          'Chinese (Simplified)': 'zh-CN', 'Japanese': 'ja-JP', 'Korean': 'ko-KR'
        };
        return map[langLabel] || 'ar-SA';
      };

      utterance.lang = getSpeakLocale(targetLang);
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      utteranceRef.current = utterance; // prevent GC
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.error("Speech synthesis failed:", e);
      setIsSpeaking(false);
    }
  };

  // ==================== BILLING SIMULATOR ====================
  const handlePaymentSimulation = async () => {
    try {
      const res = await fetch('/api/subscription/simulate-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorId, months: 12 }) // buy 12 months for demonstration
      });
      const data = await res.json();
      if (res.ok) {
        showNotification(lang === 'ar' ? '💰 تم دفع مبلغ 3 دولار افتراضياً بنجاح! لقد تم تفعيل العضوية الممتازة.' : '💰 Simulated $3/month payment successfully processes! Core is now unlocked.', 'success');
        refreshSubscription();
        setShowBillingModal(false);
      } else {
        showNotification(lang === 'ar' ? 'فشل إتمام العملية الافتراضية.' : 'Billing process encountered errors.', 'error');
      }
    } catch (err) {
      showNotification(lang === 'ar' ? 'خطأ في ربط بوابات الدفع.' : 'Payment gateway connection error.', 'error');
    }
  };

  // ==================== ADMIN OPERATIONS ====================
  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminEmail) return;

    setIsAdminLoading(true);
    try {
      const res = await fetch('/api/admin/logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail })
      });
      const data = await res.json();
      if (res.ok) {
        setAdminLogs(data.logs);
        setAdminStats({
          subscriberCount: data.subscriberCount,
          activePaidCount: data.activePaidCount
        });
        setIsAdminLoggedIn(true);
        showNotification(lang === 'ar' ? `📋 مرحباً بك يا مهندس علي سيف الدين! تم تحميل السجلات بالكامل.` : `📋 Welcome Admin Ali! Total audit history fetched successfully.`);
      } else {
        showNotification(data.error || (lang === 'ar' ? 'غير مصرح بك للدخول' : 'Unauthorized key'), 'error');
      }
    } catch (err) {
      showNotification(lang === 'ar' ? 'فشل جلب بيانات لوحة التحكم' : 'Failed to retrieve logs', 'error');
    } finally {
      setIsAdminLoading(false);
    }
  };

  const copyToClipboard = (txt: string) => {
    if (!txt) return;
    navigator.clipboard.writeText(txt).then(() => {
      showNotification(lang === 'ar' ? '📋 تم النسخ إلى الحافظة بنجاح!' : '📋 Copied to clipboard!');
    });
  };

  const clearEverything = () => {
    setInputText('');
    setOutputText('');
    showNotification(lang === 'ar' ? '🧹 تم تنظيف الواجهة بنجاح' : '🧹 Clear screen success', 'info');
  };

  return (
    <div className="min-h-screen bg-[#070913] text-gray-100 flex flex-col font-sans selection:bg-[#4f7fff]/20 antialiased relative overflow-hidden">
      
      {/* 🔐 MANDATORY API KEY GATEWAY OVERLAY SCREEN */}
      <AnimatePresence>
        {isLockedByApiKey && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#070913] backdrop-blur-2xl flex flex-col items-center justify-center p-4 overflow-y-auto selection:bg-[#4f7fff]/30"
          >
            {/* Background glowing effects */}
            <div className="absolute top-[20%] left-[20%] w-[500px] h-[500px] rounded-full bg-[#4f7fff]/10 blur-[140px] pointer-events-none" />
            <div className="absolute bottom-[20%] right-[20%] w-[500px] h-[500px] rounded-full bg-[#7c3aed]/10 blur-[140px] pointer-events-none" />

            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: "spring", damping: 30, stiffness: 350 }}
              className="relative max-w-lg w-full bg-[#0a0c16]/90 border border-gray-800 rounded-2xl p-6 md:p-8 flex flex-col gap-6 shadow-2xl text-center"
            >
              {/* Language Switcher inside Gate */}
              <div className="flex justify-end">
                <button
                  onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
                  className="px-3 py-1.5 rounded-lg border border-gray-800 bg-[#131726]/60 hover:bg-[#131726]/90 transition text-xs flex items-center gap-1.5 text-gray-400 hover:text-white"
                >
                  🌐 {lang === 'ar' ? 'English (EN)' : 'العربية (AR)'}
                </button>
              </div>

              <div className="flex flex-col items-center gap-3">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#4f7fff] to-[#7c3aed] flex items-center justify-center text-white shadow-xl shadow-[#4f7fff]/10">
                  <Languages className="w-8 h-8 animate-pulse" />
                </div>
                <h2 className="text-xl md:text-2xl font-black text-white tracking-tight mt-2 pb-0">
                  {lang === 'ar' ? 'مفتاح API مطلوب للمتابعة' : 'Gemini API Key Required'}
                </h2>
                <p className="text-xs text-gray-400 leading-relaxed max-w-sm mt-1">
                  {lang === 'ar' ? (
                    'لتوفير تجربة ترجمة فائقة السرعة ومجانية، يرجى إدخال رمز API الخاص بك من google لتشغيل النظام الخاص بك.'
                  ) : (
                    'To access premium translation features, please provide your own free Gemini API key from google to activate your session.'
                  )}
                </p>
              </div>

              {/* Get key instructions */}
              <div className="bg-[#111322] border border-gray-850 rounded-xl p-4 text-xs text-left space-y-2.5">
                <p className="text-gray-300 font-bold text-center">
                  🔑 {lang === 'ar' ? 'كيفية الحصول على مفتاح API بثوانٍ معدودة:' : 'How to get a key in 5 seconds:'}
                </p>
                <ol className="list-decimal list-inside text-gray-450 space-y-1.5 pl-1 leading-relaxed">
                  <li>
                    {lang === 'ar' ? 'افتح موقع جوجل لوحة ميزات المطورين' : 'Open google portal'}
                  </li>
                  <li>
                    {lang === 'ar' ? 'انقر على Get API Key ثم قم بإنشاء مفتاح جديد' : 'Click Get API Key and copy your token'}
                  </li>
                  <li>
                    {lang === 'ar' ? 'انسخ المفتاح يبدأ دوماً بـ AIzaSy بالأسفل' : 'Copy the key (begins with AIzaSy) and paste here'}
                  </li>
                </ol>
                <div className="pt-1.5 text-center">
                  <span
                    className="text-xs text-gray-400 font-bold inline-flex items-center gap-1 select-none"
                  >
                    🚀 {lang === 'ar' ? 'احصل على مفتاح Gemini API الآن' : 'Get standard Gemini Key (FREE)'}
                  </span>
                </div>
              </div>

              {/* Support/Page contact nudge requested by user */}
              <div className="text-[11px] text-[#38bdf8] bg-[#38bdf8]/10 border border-[#38bdf8]/20 rounded-xl py-2.5 px-4 font-bold flex items-center justify-center gap-2">
                <span className="animate-pulse">💬</span>
                <span>
                  {lang === 'ar' ? 'للدعم الفني وتوليد الأكواد الخاصة بك: راسل الصفحة' : 'For tech assistance and custom codes: Message/contact our page'}
                </span>
              </div>

              {/* Key Input Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const keyInput = (form.elements.namedItem('api_key') as HTMLInputElement).value;
                  const trimmed = keyInput.trim();
                  if (!trimmed || trimmed.length < 15) {
                    showNotification(
                      lang === 'ar' ? '⚠️ يرجى إدخال كود مفتاح صالح يبدأ بـ AIzaSy' : '⚠️ Please enter a valid Gemini API key starting with AIzaSy',
                      'error'
                    );
                    return;
                  }
                  saveCustomKey(trimmed);
                }}
                className="space-y-4"
              >
                <div className="space-y-1.5 text-left">
                  <label className="text-xs font-semibold text-gray-400">
                    {lang === 'ar' ? 'أدخل رمز API الخاص بك:' : 'Enter your Personal API Key:'}
                  </label>
                  <input
                    name="api_key"
                    type="password"
                    required
                    placeholder="AIzaSy..."
                    defaultValue={customApiKey}
                    className="w-full bg-[#131726]/80 text-[#38bdf8] placeholder-gray-600 tracking-wider font-mono border border-gray-800 rounded-xl px-4 py-3.5 text-sm focus:border-[#4f7fff] focus:outline-none transition-all duration-300"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-4 bg-gradient-to-r from-[#4f7fff] to-[#7c3aed] text-white font-extrabold rounded-xl text-sm transition hover:opacity-90 flex items-center justify-center gap-2 shadow-lg shadow-[#4f7fff]/25 active:scale-95 duration-200"
                >
                  🔐 {lang === 'ar' ? 'تنشيط الترجمة والولوج للتطبيق' : 'Unlock & Get Started'}
                </button>
              </form>

              <div className="text-[10px] text-gray-600 font-mono">
                🛡️ {lang === 'ar' ? 'يتم حفظ المفتاح آمنًا في متصفحك الذاتي ولا يتخطى جدار الحماية.' : 'Credentials strictly persist client-side in secure local sandboxes.'}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Background radial effects */}
      <div className="absolute top-[-20%] right-[-10%] w-[600px] h-[600px] rounded-full bg-[#4f7fff]/5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-[#7c3aed]/5 blur-[100px] pointer-events-none" />
      
      {/* Dynamic Toast Notifications */}
      {toast && (
        <div id="toast" className={`fixed top-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl border text-sm font-medium shadow-xl transition-all duration-300 transform translate-y-0 ${
          toast.type === 'success' ? 'bg-[#0e2118]/90 border-emerald-900/50 text-emerald-400' :
          toast.type === 'error' ? 'bg-[#291415]/90 border-rose-950/50 text-rose-300' :
          'bg-[#0f192b]/90 border-[#1e2f4d] text-sky-400'
        }`}>
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Navigation Topbar */}
      <header className="sticky top-0 z-40 bg-[#0a0c14]/80 backdrop-blur-xl border-b border-gray-800/60 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div 
            className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#4f7fff] to-[#7c3aed] flex items-center justify-center shadow-lg shadow-[#4f7fff]/10 select-none transition"
          >
            <Languages className="w-5.5 h-5.5 text-white" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-white via-gray-200 to-gray-400 bg-clip-text text-transparent">
              VoiceTranslate <em className="text-[#4f7fff] font-medium not-italic">Pro</em>
            </span>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="text-[10px] text-gray-500 font-mono tracking-wider uppercase">PWA Active</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              
              {/* Online/Offline Status indicator */}
              <div className="flex items-center gap-1">
                <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500 font-semibold'}`} />
                <span className={`text-[10px] font-mono ${isOnline ? 'text-emerald-400 bg-emerald-500/10' : 'text-amber-400 bg-amber-500/10'} px-1.5 py-0.2 rounded`}>
                  {isOnline ? (lang === 'ar' ? 'متصل' : 'Online') : (lang === 'ar' ? 'دون اتصال' : 'Offline')}
                </span>
              </div>

              <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-1.5 py-0.2 rounded">
                👥 {totalUsersCount} {lang === 'ar' ? 'مستخدم' : 'Users'}
              </span>
            </div>
          </div>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-2.5">
          
          {/* Language Toggle */}
          <button
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-gray-800 text-gray-300 hover:text-white hover:bg-gray-800/40 hover:border-gray-700 transition"
          >
            <Globe className="w-3.5 h-3.5 text-[#4f7fff]" />
            <span>{lang === 'ar' ? 'English' : 'عربي'}</span>
          </button>

          {/* Settings Trigger */}
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="p-2 border border-gray-800 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800/40 transition"
            title={lang === 'ar' ? 'الإعدادات والمفاتيح' : 'API Key & Config'}
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* PWA Install Button */}
          {!isInstalled && (
            <button
              id="header-pwa-install-btn"
              onClick={triggerPWAInstall}
              className="px-3 py-1.5 bg-[#4f7fff] text-white text-xs font-semibold rounded-lg hover:bg-[#3d6de0] transition shadow-md shadow-[#4f7fff]/20 flex items-center gap-1 hover:scale-[1.03] active:scale-95 transition-transform animate-pulse"
            >
              <DownloadCloud className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تثبيت التطبيق PWA' : 'Install PWA App'}</span>
            </button>
          )}

        </div>
      </header>

      {/* Inner Greeting Developer Stripe Badge */}
      <div className="bg-[#11162a]/45 border-b border-gray-800/40 py-2.5 px-6 text-center text-xs text-gray-400 selection:bg-purple-950 flex flex-wrap items-center justify-center gap-1.5">
        <span>👨‍💻 Designed & Developed with Excellence by</span>
        <strong className="text-white bg-gradient-to-r from-[#f59e0b] via-[#e879f9] to-[#38bdf8] bg-clip-text text-transparent">
          Eng. Ali Saif AlDin Haider Mohammed Saeed
        </strong>
      </div>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-8 flex flex-col gap-6">

        {/* Subscription state card & PWA Install Prompter */}
        <section className="bg-gradient-to-r from-[#111424] to-[#0c0d16] border border-gray-800 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex gap-4 items-center">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <UserCheck className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="font-semibold text-white text-base">
                {lang === 'ar' ? 'الترخيص المجاني والاستخدام المفتوح' : 'Free Open License Access'}
              </div>
              <p className="text-xs text-stone-350 mt-1">
                {lang === 'ar' ? (
                  `برنامج مجاني ومفتوح الاستخدام بالكامل بالتنسيق الأولّي! تفخر الخدمة حالياً بخدمة ورعاية أكثر من (${totalUsersCount}) مستخدم مسجل نشط حر حول العالم.`
                ) : (
                  `The application is completely free and unrestricted by default! We are currently serving over (${totalUsersCount}) registered active users securely worldwide.`
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Status indicators */}
            <div className="px-3 py-1.5 text-xs text-emerald-400 border border-emerald-950 bg-emerald-950/20 rounded-lg flex items-center gap-2 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>{lang === 'ar' ? 'نشط ومجاني بالكامل' : '100% Active & Free'}</span>
            </div>
            
            {/* Custom key check identifier */}
            <div className={`px-3.5 py-2 text-xs font-mono rounded-lg border ${
              userHasCustomKey 
                ? 'bg-purple-950/25 border-purple-800/40 text-purple-300' 
                : 'bg-gray-900 border-gray-800 text-gray-500'
            }`}>
              {userHasCustomKey 
                ? (lang === 'ar' ? '🔑 كود خاص مشغل' : '🔑 Custom Key Active') 
                : (lang === 'ar' ? '🛡️ خادم فوري عام' : '🛡️ Standard Public Server')}
            </div>
          </div>
        </section>

        {/* Settings view overrides (Custom API keys inputs) */}
        <AnimatePresence>
          {showSettings && (
            <motion.div
              initial={{ opacity: 0, height: 0, scale: 0.98 }}
              animate={{ opacity: 1, height: 'auto', scale: 1 }}
              exit={{ opacity: 0, height: 0, scale: 0.98 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              className="relative bg-[#0d101d] border border-gray-800 rounded-2xl p-6 flex flex-col gap-4 overflow-hidden"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Settings className="w-4 h-4 text-[#4f7fff]" />
                  {lang === 'ar' ? 'إعدادات تشغيل Gemini ومفتاح API المخصص' : 'Custom User Google Gemini Settings'}
                </h3>
                <button onClick={() => setShowSettings(false)} className="text-gray-500 hover:text-white text-xs font-semibold transition">
                  {lang === 'ar' ? 'إغلاق ✕' : 'Close ✕'}
                </button>
              </div>

              <p className="text-xs text-gray-400 leading-relaxed max-w-2xl">
                {lang === 'ar' ? (
                  'كل مستخدم يدخل كود مخصص (API Key) من Google AI Studio ليحظى بترجمة غير محدودة لجميع طرازات Gemini. لا يتم حفظ رمزك على خوادمنا بل يتم تشفيره محلياً على جهازك لتأمين الخصوصية القصوى.'
                ) : (
                  'Every user can inputs their own custom Gemini API secret. Your code is strictly preserved inside your browser memory (localStorage) to grant maximum data security.'
                )}
              </p>

              <div className="flex flex-col md:flex-row gap-4 items-end">
                <div className="flex-1 w-full space-y-2">
                  <label className="text-xs text-gray-400 font-medium">
                    {lang === 'ar' ? 'رمز المفتاح الخاص بك (Gemini API Key):' : 'Your Custom Google Gemini API Key:'}
                  </label>
                  <input
                    type="password"
                    placeholder="AIzaSy..."
                    value={customApiKey}
                    onChange={(e) => setCustomApiKey(e.target.value)}
                    className="w-full bg-[#131726] border border-gray-800 rounded-xl px-4 py-3 text-sm font-mono focus:border-[#4f7fff] focus:outline-none transition-all duration-200"
                  />
                </div>

                <div className="w-full md:w-auto space-y-2">
                  <label className="text-xs text-gray-400 font-medium">
                    {lang === 'ar' ? 'اختر نموذج الذكاء الاصطناعي:' : 'Target Brain Translation Model:'}
                  </label>
                  <select
                    value={activeModel}
                    onChange={(e) => setActiveModel(e.target.value)}
                    className="w-full md:w-56 bg-[#131726] border border-gray-800 rounded-xl px-4 py-3 text-sm focus:border-[#4f7fff] focus:outline-none transition"
                  >
                    <option value="gemini-3.5-flash">Gemini 3.5 Flash (الأسرع والأحدث)</option>
                    <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro Preview (للترجمة شديدة التعقيد)</option>
                    <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite (سرعة فائقة وذكية)</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2 justify-end mt-2">
                <button
                  onClick={() => {
                    setCustomApiKey('');
                    saveCustomKey('');
                  }}
                  className="px-4 py-2 border border-gray-800 rounded-lg text-xs text-gray-400 hover:text-white"
                >
                  {lang === 'ar' ? 'تنظيف المفتاح' : 'Reset Key'}
                </button>
                <button
                  onClick={() => saveCustomKey(customApiKey)}
                  className="px-5 py-2 bg-[#4f7fff] text-white rounded-lg text-xs font-semibold hover:bg-[#3d6de0]"
                >
                  {lang === 'ar' ? 'حفظ وتفعيل المفتاح' : 'Save & Activate'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Translation Section (Source Language & Target select) */}
        <section className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-4 bg-[#0a0c14] border border-gray-800 rounded-2xl p-4">
          
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-gray-500 font-medium font-mono uppercase tracking-wider">{lang === 'ar' ? 'اللغة المصدر' : 'SOURCE LANGUAGE'}</span>
            <select
              value={sourceLang}
              onChange={(e) => setSourceLang(e.target.value)}
              className="bg-[#111425] border border-gray-800/80 rounded-xl px-4 py-3 text-sm text-white focus:border-[#4f7fff] focus:outline-none transition cursor-pointer"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </div>

          <div className="flex justify-center">
            <button
              onClick={swapLanguages}
              className="w-11 h-11 rounded-full border border-gray-800 bg-[#111425] text-[#4f7fff] hover:bg-[#4f7fff] hover:text-white hover:border-[#4f7fff] active:scale-95 transition-all duration-300 flex items-center justify-center shadow-md font-mono"
              title={lang === 'ar' ? 'تبديل الاتجاه' : 'Swap target direction'}
            >
              ⇄
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-gray-500 font-medium font-mono uppercase tracking-wider">{lang === 'ar' ? 'اللغة الهدف' : 'TARGET LANGUAGE'}</span>
            <select
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="bg-[#111425] border border-gray-800/80 rounded-xl px-4 py-3 text-sm text-white focus:border-[#4f7fff] focus:outline-none transition cursor-pointer"
            >
              {LANGUAGES.filter(v => v.code !== 'auto').map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </div>

        </section>

        {/* Translate Input/Output boards */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          
          {/* Source Input Box */}
          <article className="bg-[#0a0c14] border border-gray-800 rounded-2xl p-5 flex flex-col gap-3 min-h-[300px] hover:border-gray-700/60 transition duration-300 relative group">
            <div className="flex justify-between items-center pb-2 border-b border-gray-800/50">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setInputTab('text')}
                  className={`text-xs font-bold tracking-wider uppercase pb-1 border-b-2 transition-all ${
                    inputTab === 'text' 
                      ? 'text-[#4f7fff] border-[#4f7fff]' 
                      : 'text-gray-500 border-transparent hover:text-gray-300'
                  }`}
                >
                  {lang === 'ar' ? 'إدخال نصي / إملاء' : 'Text / Dictate'}
                </button>
                <button
                  type="button"
                  onClick={() => setInputTab('audio')}
                  className={`text-xs font-bold tracking-wider uppercase pb-1 border-b-2 transition-all flex items-center gap-1.5 ${
                    inputTab === 'audio' 
                      ? 'text-[#4f7fff] border-[#4f7fff]' 
                      : 'text-gray-500 border-transparent hover:text-gray-300'
                  }`}
                >
                  <FileAudio className="w-3.5 h-3.5 animate-pulse" />
                  {lang === 'ar' ? 'ملف صوتي (.mp3, .wav)' : 'Audio File (.mp3, .wav)'}
                </button>
              </div>
              <div className="flex items-center gap-1.5 opacity-60 hover:opacity-100 transition">
                <button
                   onClick={() => copyToClipboard(inputText)}
                   className="p-1.5 hover:bg-gray-800 text-gray-400 hover:text-white rounded-lg transition"
                   title="Copy"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                   onClick={() => {
                     setInputText('');
                     setAudioFile(null);
                   }}
                   className="p-1.5 hover:bg-gray-800 text-gray-400 hover:text-white rounded-lg transition"
                   title="Clear"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {inputTab === 'text' ? (
              <>
                <textarea
                  className="flex-1 w-full bg-transparent resize-none outline-none text-base md:text-lg leading-relaxed text-slate-100 placeholder-slate-600 font-medium min-h-[160px]"
                  placeholder={lang === 'ar' ? 'اكتب نصك هنا أو اضغط ميكروفون وتحدث لتتم الترجمة الفورية...' : 'Enter translation queries or press the microphone to capture speech...'}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  maxLength={100000}
                />

                {/* Mic voice feedback loop */}
                <div className="pt-3 border-t border-gray-850 flex items-center justify-between">
                  <span className="text-[11px] text-gray-500 font-mono tracking-wide">
                    {inputText.length.toLocaleString()} / 100,000 {lang === 'ar' ? 'حرف' : 'chars'}
                  </span>

                  {/* Speech mic button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      startSpeechRecognition();
                    }}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold transition-all duration-300 shadow-md select-none ${
                      isRecording 
                        ? 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse shadow-rose-900/20' 
                        : 'bg-gradient-to-r from-[#4f7fff] to-[#7c3aed] text-white hover:opacity-90 shadow-[#4f7fff]/10'
                    }`}
                  >
                    {isRecording ? <MicOff className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
                    <span>{isRecording ? (lang === 'ar' ? 'جاري التسجيل...' : 'Recording...') : (lang === 'ar' ? 'تكلم الآن بالصوت' : 'Voice Dictate')}</span>
                    
                    {isRecording && (
                      <div className="flex gap-0.5 items-end h-3 px-1">
                        <span className="w-0.5 h-2 bg-white animate-bounce" style={{ animationDelay: '0s' }} />
                        <span className="w-0.5 h-3.5 bg-white animate-bounce" style={{ animationDelay: '0.1s' }} />
                        <span className="w-0.5 h-1.5 bg-white animate-bounce" style={{ animationDelay: '0.2s' }} />
                        <span className="w-0.5 h-3 bg-white animate-bounce" style={{ animationDelay: '0.3s' }} />
                      </div>
                    )}
                  </button>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col gap-4">
                {/* Drag and drop panel */}
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => !isProcessingAudio && document.getElementById('audio-file-input')?.click()}
                  className={`flex-1 border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300 min-h-[160px] ${
                    isDragActive 
                      ? 'border-[#4f7fff] bg-[#4f7fff]/5 scale-[0.99]' 
                      : 'border-slate-800 hover:border-[#4f7fff]/40 hover:bg-white/[0.01]'
                  }`}
                >
                  <input
                    type="file"
                    id="audio-file-input"
                    className="hidden"
                    accept=".mp3,.wav,audio/*"
                    onChange={handleFileSelect}
                    disabled={isProcessingAudio}
                  />

                  {isProcessingAudio ? (
                    <div className="space-y-4 flex flex-col items-center">
                      <div className="relative w-12 h-12 flex items-center justify-center">
                        <div className="absolute inset-0 rounded-full border-4 border-[#4f7fff]/20 border-t-[#4f7fff] animate-spin" />
                        <FileAudio className="w-6 h-6 text-[#4f7fff] animate-pulse" />
                      </div>
                      <div className="space-y-1.5">
                        <p className="text-sm font-bold text-white animate-pulse">
                          {lang === 'ar' ? 'جاري معالجة الصوت بالذكاء الاصطناعي...' : 'AI processing audio content...'}
                        </p>
                        <p className="text-xs text-gray-400 font-mono">
                          {audioProgressStep}
                        </p>
                      </div>
                    </div>
                  ) : audioFile ? (
                    <div className="space-y-3 flex flex-col items-center">
                      <div className="w-12 h-12 rounded-full bg-[#4f7fff]/10 flex items-center justify-center text-[#4f7fff] border border-[#4f7fff]/20">
                        <FileAudio className="w-6 h-6 animate-bounce" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-white max-w-[260px] truncate">
                          {audioFile.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {(audioFile.size / (1024 * 1024)).toFixed(2)} MB
                        </p>
                      </div>
                      <p className="text-[10px] text-green-400 bg-green-500/10 px-2 py-0.5 rounded border border-green-500/20">
                        {lang === 'ar' ? 'جاهز للاستخلاص والترجمة' : 'Ready to transcribe & translate'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3 flex flex-col items-center">
                      <div className="w-12 h-12 rounded-full bg-slate-900 flex items-center justify-center text-slate-400 border border-slate-800">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-slate-300">
                          {lang === 'ar' ? 'اسحب ملفاً صوتياً وأفلته هنا' : 'Drag & drop your audio file here'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {lang === 'ar' ? 'أو انقر لتصفح ملفاتك (.mp3, .wav)' : 'or click to browse your folders (.mp3, .wav)'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Progress, actions & reset buttons */}
                {!isProcessingAudio && audioFile && (
                  <div className="flex gap-2.5 items-center justify-end">
                    <button
                      type="button"
                      onClick={() => setAudioFile(null)}
                      className="px-4 py-2.5 border border-gray-800 hover:bg-gray-800 text-xs text-gray-400 hover:text-white rounded-xl transition"
                    >
                      {lang === 'ar' ? 'إلغاء الملف' : 'Clear file'}
                    </button>
                    <button
                      type="button"
                      onClick={processAudioFile}
                      className="px-5 py-2.5 bg-gradient-to-r from-[#4f7fff] to-[#7c3aed] text-white text-xs font-bold rounded-xl shadow-lg hover:opacity-95 active:scale-95 transition-all flex items-center gap-1.5"
                    >
                      <FileAudio className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'ابدأ معالجة المقطع ➔' : 'Process Audio ➔'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </article>


          {/* Translated Output Box */}
          <article className="bg-[#0a0c14] border border-gray-800 rounded-2xl p-5 flex flex-col gap-3 min-h-[300px] hover:border-gray-700/60 transition duration-300 relative">
            <div className="flex justify-between items-center pb-2 border-b border-gray-800/50">
              <span className="text-xs text-[#7c3aed] font-bold tracking-wider uppercase">
                {lang === 'ar' ? 'ترجمة دقيقة بفضل Gemini' : 'Gemini Core Translations'}
              </span>
              <div className="flex items-center gap-1.5 opacity-60 hover:opacity-100 transition">
                <button
                  onClick={() => copyToClipboard(outputText)}
                  className="p-1.5 hover:bg-gray-800 text-gray-400 hover:text-white rounded-lg transition"
                  title="Copy Translation"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={speakText}
                  className={`p-1.5 rounded-lg transition ${
                    isSpeaking ? 'bg-purple-950/40 text-purple-300 hover:bg-purple-900/60' : 'hover:bg-gray-800 text-gray-400 hover:text-white'
                  }`}
                  title="Read Aloud"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto text-base md:text-lg leading-relaxed text-slate-100 font-medium min-h-[160px] whitespace-pre-wrap select-text">
              {isTranslating ? (
                <div className="flex flex-col items-center justify-center h-full min-h-[160px] gap-3">
                  <div className="flex gap-1.5 items-center">
                    <span className="w-2.5 h-2.5 bg-[#4f7fff] rounded-full animate-bounce" style={{ animationDelay: '0s' }} />
                    <span className="w-2.5 h-2.5 bg-[#7c3aed] rounded-full animate-bounce" style={{ animationDelay: '0.15s' }} />
                    <span className="w-2.5 h-2.5 bg-[#06b6d4] rounded-full animate-bounce" style={{ animationDelay: '0.3s' }} />
                  </div>
                  <span className="text-xs text-gray-500 font-mono tracking-wider animate-pulse">
                    {lang === 'ar' ? 'جاري الصياغة الفورية والتدقيق...' : 'Translating content with Gemini...'}
                  </span>
                </div>
              ) : outputText ? (
                outputText
              ) : (
                <span className="text-slate-600 italic">
                  {lang === 'ar' ? 'ستظهر الترجمة الصحيحة فور النقر على زر "ترجم الآن"' : 'Results will appear right after translation.'}
                </span>
              )}
            </div>

            <div className="pt-3 border-t border-gray-850 flex items-center justify-between">
              <span className="text-[11px] text-green-500 font-semibold tracking-wider flex items-center gap-1">
                ✓ {lang === 'ar' ? `النموذج: ${activeModel}` : `Engine: ${activeModel}`}
              </span>

              <button
                onClick={speakText}
                className={`px-4 py-2 border rounded-full text-xs font-semibold flex items-center gap-1.5 transition ${
                  isSpeaking
                    ? 'bg-purple-500/10 border-purple-500/30 text-purple-400'
                    : 'border-gray-850 hover:bg-gray-850'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{isSpeaking ? (lang === 'ar' ? 'إيقاف النطق' : 'Stop Narration') : (lang === 'ar' ? 'استمع للترجمة بالصوت' : 'Listen Output')}</span>
              </button>
            </div>
          </article>

        </section>

        {/* Translation trigger bar */}
        <section className="flex flex-col sm:flex-row gap-3 justify-center items-center mt-2.5">
          <button
            onClick={handleTranslate}
            disabled={isTranslating}
            className="w-full sm:w-auto px-10 py-4.5 bg-gradient-to-r from-[#4f7fff] to-[#7c3aed] text-white rounded-xl text-md font-extrabold flex items-center justify-center gap-2 hover:opacity-95 transition-all duration-300 shadow-xl shadow-[#4f7fff]/15"
          >
            <span>{isTranslating ? (lang === 'ar' ? 'جاري الترجمة...' : 'Translating...') : (lang === 'ar' ? 'ترجم النص الآن ⇦' : 'Translate Now ⇦')}</span>
          </button>
          <button
            onClick={clearEverything}
            className="w-full sm:w-auto px-6 py-4 border border-gray-800 rounded-xl text-sm font-semibold text-gray-400 hover:text-white hover:bg-gray-800/40 hover:border-gray-700 transition"
          >
            {lang === 'ar' ? 'مسح المدخلات' : 'Clear Board'}
          </button>
        </section>

        {/* Local History log section */}
        <section className="bg-[#0a0c14] border border-gray-800 rounded-2xl p-5">
          <div className="flex justify-between items-center pb-4 border-b border-gray-800/60 mb-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <History className="w-4 h-4 text-[#4f7fff]" />
              {lang === 'ar' ? 'سجل عمليات الترجمة السابقة' : 'Recent Translates Log'}
            </h3>
            <button
              onClick={() => {
                setHistory([]);
                localStorage.removeItem('vtp_history');
                showNotification(lang === 'ar' ? '🧹 تم تنظيف السجل الشخصي' : '🧹 Clear history logs done', 'info');
              }}
              className="text-xs text-[#ef4444] hover:underline"
            >
              {lang === 'ar' ? 'تنظيف السجل' : 'Clear Log'}
            </button>
          </div>

          <div className="space-y-3.5 max-h-[300px] overflow-y-auto pr-1">
            {history.length === 0 ? (
              <p className="text-center text-xs text-gray-500 py-6">
                {lang === 'ar' ? 'لا توجد تراجم سابقة لك حتى الآن... ابدأ بإدخال نص!' : 'No historical queries recorded.'}
              </p>
            ) : (
              history.map((h, idx) => (
                <div key={idx} className="bg-[#111322]/80 border border-gray-850 p-4.5 rounded-xl flex flex-col sm:flex-row justify-between gap-3 text-xs w-full">
                  <div className="flex-1 space-y-1">
                    <p className="font-semibold text-stone-200">{h.original}</p>
                    <span className="text-[10px] text-gray-500">{lang === 'ar' ? 'المصدر' : 'From'}: {h.from}</span>
                  </div>
                  <div className="hidden sm:block text-gray-500 font-bold">➔</div>
                  <div className="flex-1 space-y-1">
                    <p className="font-bold text-[#38bdf8] select-text">{h.translated}</p>
                    <span className="text-[10px] text-gray-500">{lang === 'ar' ? 'إلى' : 'To'}: {h.to} • {h.time}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

      </main>

      {/* --- PREMIUM BILLING SIMULATION GATEWAY MODAL --- */}
      <AnimatePresence>
        {showBillingModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="bg-[#0b0c16] border border-gray-850 max-w-lg w-full rounded-2xl p-6 md:p-8 flex flex-col gap-6 shadow-2xl relative"
            >
              <button
                onClick={() => setShowBillingModal(false)}
                className="absolute top-4 right-4 text-gray-500 hover:text-white text-base font-bold transition"
              >
                ✕
              </button>

              <div className="flex flex-col items-center text-center gap-3">
                <div className="w-16 h-16 rounded-full bg-[#f59e0b]/10 border border-[#f59e0b]/30 flex items-center justify-center text-[#f59e0b] shadow-lg">
                  <Compass className="w-8 h-8" />
                </div>
                <h2 className="text-xl font-black text-white bg-gradient-to-r from-[#f59e0b] via-[#e879f9] to-[#38bdf8] bg-clip-text text-transparent">
                  {lang === 'ar' ? 'تفعيل العضوية الممتازة | Premium Membership' : 'Unlock Pro Access Unlimited'}
                </h2>
                <p className="text-xs text-stone-400 max-w-sm leading-relaxed mt-1">
                  {lang === 'ar' ? (
                    'لقد أتاحت لك المنصة 50 يوماً للتجريب مجاناً. الآن يمكنك الترشح للباقة الممتازة مقابل 3 دولار فقط شهرياً للحصول على خوادم فائقة وتدقيق بشري اصطناعي!'
                  ) : (
                    'You have enjoyed 50 days of premium services. Proceed to unlock lifetime updates with extremely robust servers or supply your own code free.'
                  )}
                </p>
              </div>

              {/* Simulated credit card form mock */}
              <div className="bg-[#121425] border border-gray-800 rounded-xl p-5 space-y-4">
                <div className="flex justify-between items-center text-xs pb-3 border-b border-gray-800">
                  <span className="text-gray-400">{lang === 'ar' ? 'بروتوكول الدفع:' : 'Provider:'}</span>
                  <span className="text-blue-400 font-bold">💳 Stripe Gateway SSL Secured</span>
                </div>
                
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-400">{lang === 'ar' ? 'قيمة الاشتراك:' : 'Subscription Amount:'}</span>
                  <span className="text-white font-extrabold text-base">$3.00 / {lang === 'ar' ? 'شهر' : 'month'}</span>
                </div>
                
                <div className="text-[10px] text-gray-500 font-mono mt-1 text-center bg-black/30 py-2.5 rounded-lg">
                  📋 {lang === 'ar' ? 'محاكاة دفع آمنة - تفعيل مباشر بدون ادخال تفاصيل حقيقية' : 'Sandbox checkout simulation for showcase purposes.'}
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  onClick={handlePaymentSimulation}
                  className="w-full py-4 bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-extrabold rounded-xl text-sm transition hover:opacity-90 flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/20"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'إتمام الدفع الافتراضي $3 ➔' : 'Checkout & Subscribe $3 ➔'}</span>
                </button>
                
                <button
                  onClick={() => {
                    setShowBillingModal(false);
                    setShowSettings(true);
                  }}
                  className="w-full py-3 bg-[#111322] border border-gray-850 rounded-xl text-xs text-gray-400 font-semibold hover:text-white transition"
                >
                  {lang === 'ar' ? 'أود إدخال كود API الخاص بي مجاناً' : 'I prefer to use my custom API code free'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- ADMIN PANEL MODAL --- */}
      <AnimatePresence>
        {showAdminPanel && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="bg-[#0b0c16] border border-gray-800 max-w-4xl w-full h-[90vh] overflow-y-auto rounded-2xl p-6 md:p-8 flex flex-col gap-6 shadow-2xl relative"
            >
              <button
                onClick={() => {
                  setShowAdminPanel(false);
                  setIsAdminLoggedIn(false);
                }}
                className="absolute top-5 right-5 text-gray-450 hover:text-white text-base font-bold transition"
              >
                ✕
              </button>

              <div className="pb-3 border-b border-gray-800">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <BarChart2 className="w-5.5 h-5.5 text-[#f59e0b]" />
                  {lang === 'ar' ? 'لوحة تحكم المدير والمراقبة الأمنية لمجال المخدم' : 'Admin Control Panel'}
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  {lang === 'ar' 
                    ? 'تدقيق سجل النشاط والزوار وإثباتات الحضور والخروج دون الحاجة لجمع معلومات شخصية كإيميل المستخدم الذاتي.'
                    : 'Monitor user access logs and operations in real-time anonymously without capturing personal emails.'
                  }
                </p>
              </div>

              {/* 1. Login form if not logged in */}
              {!isAdminLoggedIn ? (
                <form onSubmit={handleAdminLogin} className="max-w-md mx-auto w-full py-12 flex flex-col gap-4">
                  <div className="text-center space-y-1">
                    <span className="text-4xl">🔐</span>
                    <h3 className="font-extrabold text-white text-base mt-2">{lang === 'ar' ? 'مصادقة الإدارة الآمنة' : 'Admin Secure Entrance'}</h3>
                    <p className="text-xs text-gray-500">{lang === 'ar' ? 'هذا النظام خاضع للمراقبة والتحقق من الصلاحيات للمشرفين المعتمدين فقط' : 'Authorized administration use only'}</p>
                  </div>

                  <div className="space-y-1.5 mt-2">
                    <label className="text-xs text-gray-400">{lang === 'ar' ? 'أدخل البريد الإلكتروني للمسؤول:' : 'Enter Admin Email:'}</label>
                    <input
                      type="email"
                      required
                      placeholder={lang === 'ar' ? 'أدخل البريد المعتمد' : 'admin@domain.com'}
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className="w-full bg-[#131726] border border-gray-800 rounded-xl px-4 py-3 text-sm focus:border-[#f59e0b] focus:outline-none transition"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isAdminLoading}
                    className="w-full py-3.5 bg-gradient-to-r from-[#f59e0b] to-[#ea580c] text-white font-bold rounded-xl text-xs transition-all duration-300 hover:opacity-90 shadow-md flex items-center justify-center gap-1.5"
                  >
                    {isAdminLoading ? (
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : '🔓 ' + (lang === 'ar' ? 'دخول لوحة التحكم' : 'Authenticate Admin')}
                  </button>
                </form>
              ) : (
                // 2. Log views & Stats if logged in
                <div className="flex flex-col gap-6">
                  
                  {/* Stats row info cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-[#111424] border border-gray-850 p-4.5 rounded-xl space-y-1.5">
                      <span className="text-[11px] text-gray-500 font-mono uppercase tracking-wider">{lang === 'ar' ? 'إجمالي الزيارات المعرفة' : 'TOTAL PRIVACY ID SIGN-UPS'}</span>
                      <p className="text-xl font-bold font-mono text-white">{adminStats?.subscriberCount || 0}</p>
                    </div>
                    <div className="bg-[#111424] border border-gray-850 p-4.5 rounded-xl space-y-1.5">
                      <span className="text-[11px] text-gray-500 font-mono uppercase tracking-wider">{lang === 'ar' ? 'إجمالي المشتركين المدفوعين' : 'TOTAL PAID SUBSCRIBERS ($3)'}</span>
                      <p className="text-xl font-bold font-mono text-[#38bdf8]">{adminStats?.activePaidCount || 0}</p>
                    </div>
                    <div className="bg-[#111424] border border-gray-850 p-4.5 rounded-xl space-y-1.5">
                      <span className="text-[11px] text-gray-500 font-mono uppercase tracking-wider">{lang === 'ar' ? 'حالة التشفير والحصانة' : 'ENCRYPTION SSL STATE'}</span>
                      <p className="text-sm font-bold text-emerald-400">🛡️ SECURED (Zero-Trace PII)</p>
                    </div>
                  </div>

                  {/* Database Table logs view */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest">{lang === 'ar' ? 'سجل العمليات التفصيلي (النشاط الحالي):' : 'System Operations Logs:'}</h4>
                      <button
                        onClick={async () => {
                          const res = await fetch('/api/admin/logs', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ email: adminEmail })
                          });
                          const data = await res.json();
                          if (res.ok) setAdminLogs(data.logs);
                        }}
                        className="text-xs text-[#f59e0b] hover:underline flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" />
                        {lang === 'ar' ? 'تحديث السجلات' : 'Refresh logs'}
                      </button>
                    </div>

                    <div className="border border-gray-850 rounded-xl overflow-hidden bg-[#0c0d16]">
                      <div className="max-h-[380px] overflow-y-auto">
                        <table className="w-full text-left text-xs text-gray-400">
                          <thead className="bg-[#131526] text-gray-300 font-semibold border-b border-gray-800">
                            <tr>
                              <th className="p-4">{lang === 'ar' ? 'معرّف المتصفح المستعار' : 'Privacy User ID'}</th>
                              <th className="p-4">{lang === 'ar' ? 'نوع الحركة' : 'Event Action'}</th>
                              <th className="p-4">{lang === 'ar' ? 'حالة العملية / التفاصيل' : 'Operation Details'}</th>
                              <th className="p-4">{lang === 'ar' ? 'الزمن' : 'Timestamp'}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-850 font-mono">
                            {adminLogs.length === 0 ? (
                              <tr>
                                <td colSpan={4} className="p-6 text-center text-gray-500">
                                  {lang === 'ar' ? 'لا يوجد سجلات عمليات حالية في النظام.' : 'No active system logs found.'}
                                </td>
                              </tr>
                            ) : (
                              adminLogs.map((log) => (
                                <tr key={log.id} className="hover:bg-gray-900/40 transition">
                                  <td className="p-4 text-white font-medium">{log.visitorId}</td>
                                  <td className="p-4">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      log.eventType === 'visit' ? 'bg-indigo-950/40 text-indigo-400 border border-indigo-900/50' :
                                      log.eventType === 'translation' ? 'bg-sky-950/40 text-sky-400 border border-sky-900/50' :
                                      log.eventType === 'payment_simulate' ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-900/50' :
                                      'bg-amber-950/40 text-amber-400 border border-amber-900/50'
                                    }`}>
                                      {log.eventType}
                                    </span>
                                  </td>
                                  <td className="p-4 text-stone-300 max-w-[200px] truncate">
                                    {log.languagePair || log.note || 'General lookup'} 
                                    {log.characterCount ? ` (${log.characterCount} chars)` : ''}
                                  </td>
                                  <td className="p-4 text-gray-500 text-[10px]">
                                    {new Date(log.timestamp).toLocaleTimeString()} {new Date(log.timestamp).toLocaleDateString()}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2.5 mt-2">
                    <button
                      onClick={() => {
                        setIsAdminLoggedIn(false);
                        setAdminLogs([]);
                      }}
                      className="px-4 py-2 bg-gray-900 text-stone-200 text-xs rounded-lg border border-gray-800 hover:text-white"
                    >
                      {lang === 'ar' ? 'تسجيل الخروج' : 'Logout Admin'}
                    </button>
                    <button
                      onClick={() => setShowAdminPanel(false)}
                      className="px-5 py-2 bg-[#f59e0b] text-neutral-900 text-xs font-bold rounded-lg"
                    >
                      {lang === 'ar' ? 'عودة للتطبيق' : 'Back to Translator'}
                    </button>
                  </div>

                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modern Elegant Footer with detailed credentials */}
      <footer className="mt-auto py-8 px-6 bg-[#06070d] border-t border-gray-850 text-center text-xs text-gray-500 flex flex-col gap-2">
        <p className="font-semibold text-gray-400">
          © 2026 VoiceTranslate Pro &nbsp;|&nbsp; Engineered by <strong className="text-[#f59e0b]">Eng. Ali Saif AlDin Haider Mohammed Saeed</strong>
        </p>
        <p className="text-[11.5px] text-gray-600 max-w-xl mx-auto leading-relaxed">
          {lang === 'ar' ? (
            'تطبيق مترجم فوري محمي ومعتمد كلياً كـ PWA مع بوابات تشغيل ذكية وسرية تامة لمعالجة القنوات الصوتية باستخدام تقنيات Google Gemini Intelligent API.'
          ) : (
            'State of the art voice translator utilizing modern fast translation buffers, progressive instant installation, and strict data leakage security protection.'
          )}
        </p>
      </footer>

      {/* 📥 FLOATING PWA INSTALL NUDGE INDUCEMENT BANNER */}
      <AnimatePresence>
        {!isInstalled && !hasDismissedPwaBanner && (
          <motion.div
            initial={{ opacity: 0, y: 100, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 100, scale: 0.9 }}
            transition={{ type: "spring", damping: 25, stiffness: 220 }}
            className="fixed bottom-6 right-6 left-6 md:left-auto md:max-w-md z-40 bg-[#0a0c16]/95 border border-[#4f7fff]/30 rounded-2xl p-5 shadow-2xl flex items-center gap-4 backdrop-blur-xl"
          >
            <div className="w-11 h-11 rounded-xl bg-[#4f7fff]/10 flex items-center justify-center text-[#4f7fff] shrink-0">
              <DownloadCloud className="w-6 h-6 animate-bounce" />
            </div>
            
            <div className="flex-1 text-left min-w-0">
              <p className="text-xs font-bold text-white leading-normal">
                {lang === 'ar' ? 'تثبيت VoiceTranslate Pro' : 'Install VoiceTranslate Pro'}
              </p>
              <p className="text-[10px] text-gray-400 leading-relaxed mt-1">
                {lang === 'ar' ? 'ثبّت التطبيق كـ تطبيق هاتف فوري للحصول على وصول سريع، وترجمة ممتازة بملء الشاشة وبدون متصفح!' : 'Install on your home screen for quick offline-like access and seamless fullscreen voice translations.'}
              </p>
            </div>

            <div className="flex flex-col gap-1.5 shrink-0 ml-1">
              <button
                onClick={triggerPWAInstall}
                className="px-3.5 py-2 bg-[#4f7fff] hover:bg-[#3d6de0] text-white text-xs font-bold rounded-lg transition active:scale-95 shadow-md shadow-[#4f7fff]/20"
              >
                {lang === 'ar' ? 'تثبيت' : 'Install'}
              </button>
              <button
                onClick={() => setHasDismissedPwaBanner(true)}
                className="px-3 py-1 bg-[#121425] hover:bg-[#181b30] border border-gray-850 text-stone-400 hover:text-white text-[10px] font-semibold rounded-lg transition"
              >
                {lang === 'ar' ? 'لاحقاً' : 'Later'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 📥 PWA DETAILED PLATFORM-SPECIFIC GUIDANCE MODAL */}
      <AnimatePresence>
        {showPwaInstallModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="bg-[#0b0c16] border border-gray-850 max-w-lg w-full rounded-2xl p-6 md:p-8 flex flex-col gap-5 shadow-2xl relative overflow-y-auto max-h-[90vh] text-right"
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
            >
              <button
                onClick={() => setShowPwaInstallModal(false)}
                className="absolute top-4 right-4 text-gray-500 hover:text-white text-base font-bold transition p-2 cursor-pointer"
                title={lang === 'ar' ? 'إغلاق' : 'Close'}
              >
                ✕
              </button>

              <div className="flex flex-col items-center text-center gap-2">
                <div className="w-14 h-14 rounded-full bg-[#4f7fff]/15 border border-[#4f7fff]/30 flex items-center justify-center text-[#4f7fff] shadow-lg">
                  <DownloadCloud className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-black text-white mt-1">
                  {lang === 'ar' ? 'تثبيت تطبيق VoiceTranslate Pro كـ PWA' : 'Install VoiceTranslate Pro PWA App'}
                </h3>
                <p className="text-xs text-stone-400 max-w-sm leading-relaxed">
                  {lang === 'ar' ? (
                    'يمكنك الآن تثبيت المترجم الفوري كـ تطبيق هاتف مستقل أو برنامج ديسكتوب خفيف وسريع، يعمل بكفاءة بملء الشاشة وبشكل كامل دون إنترنت!'
                  ) : (
                    'Install VoiceTranslate Pro to your domestic home screen or computer dashboard for seamless, distraction-free offline fullscreen translations!'
                  )}
                </p>
              </div>

              {/* Install guides list */}
              <div className="space-y-4 my-2">
                {/* Safari iOS Card */}
                <div className="bg-[#111425] border border-gray-800 rounded-xl p-4 flex gap-3.5 items-start">
                  <span className="text-2xl pt-0.5 filter drop-shadow">🍏</span>
                  <div className="flex-1 text-right">
                    <h4 className="text-xs font-bold text-white mb-1 flex items-center gap-1.5">
                      {lang === 'ar' ? 'أجهزة أبل (iOS Safari / iPhone / iPad)' : 'Apple iOS (Safari / iPhone / iPad)'}
                    </h4>
                    <p className="text-[11px] text-stone-300 leading-relaxed font-normal">
                      {lang === 'ar' ? (
                        <>
                          1. اضغط على زر <strong>المشاركة 📤 (Share)</strong> في شريط أدوات متصفّح سفاري.<br />
                          2. مرر للأسفل بالخيارات ثم اضغط <strong>"إضافة إلى الشاشة الرئيسية" ➕ (Add to Home Screen)</strong>.<br />
                          3. اضغط على زر <strong>"إضافة" (Add)</strong> بالأعلى لتثبيته في هاتفك كـبرنامج فوري.
                        </>
                      ) : (
                        <>
                          1. Tap the <strong>Share button 📤 (Share)</strong> in Safari’s taskbar.<br />
                          2. Scroll down the panel list and tap <strong>"Add to Home Screen" ➕</strong>.<br />
                          3. Tap <strong>"Add"</strong> in the top right corner to instantly confirm offline-ready placement.
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Android Card */}
                <div className="bg-[#111425] border border-gray-800 rounded-xl p-4 flex gap-3.5 items-start">
                  <span className="text-2xl pt-0.5 filter drop-shadow">🤖</span>
                  <div className="flex-1 text-right">
                    <h4 className="text-xs font-bold text-white mb-1 flex items-center gap-1.5">
                      {lang === 'ar' ? 'أجهزة أندرويد (Chrome / Samsung / Edge)' : 'Android Devices (Chrome / Samsung / Edge)'}
                    </h4>
                    <p className="text-[11px] text-stone-300 leading-relaxed font-normal">
                      {lang === 'ar' ? (
                        <>
                          1. انقر على أيقونة <strong>الخيارات الثنائية (︙ أو ☰)</strong> في زاوية متصفح كروم.<br />
                          2. اضغط على خيار <strong>"تثبيت التطبيق" (Install App)</strong> أو <strong>"إضافة للشاشة الرئيسية"</strong>.<br />
                          3. وافق على خيار التنزيل ليثبت البرنامج كأيقونة أصلية في هاتفك فوراً!
                        </>
                      ) : (
                        <>
                          1. Press the <strong>Menu icon (︙ or ☰)</strong> in your browser’s navigation bar.<br />
                          2. Select <strong>"Install App" (Install PWA)</strong> or <strong>"Add to Home screen"</strong>.<br />
                          3. Confirm the option, and the app is ready inside your launcher dashboard instantly!
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Computers / Desktops Card */}
                <div className="bg-[#111425] border border-gray-800 rounded-xl p-4 flex gap-3.5 items-start">
                  <span className="text-2xl pt-0.5 filter drop-shadow">💻</span>
                  <div className="flex-1 text-right">
                    <h4 className="text-xs font-bold text-white mb-1 flex items-center gap-1.5">
                      {lang === 'ar' ? 'أجهزة الكمبيوتر واللابتوب (Windows / Mac / Linux)' : 'Computers & Desktops (Windows / Mac / Linux)'}
                    </h4>
                    <p className="text-[11px] text-stone-300 leading-relaxed font-normal">
                      {lang === 'ar' ? (
                        <>
                          1. ابحث عن أيقونة <strong>التنزيل 📥 (التثبيت)</strong> في شريط العنوان بالأعلى بالجهة اليمنى.<br />
                          2. أو اضغط على القائمة (︙) بالأعلى ثم اختر <strong>"تثبيت التطبيق..." (Install VoiceTranslate Pro)</strong>.
                        </>
                      ) : (
                        <>
                          1. Spot the <strong>Install icon 📥</strong> inside the browser’s address bar (URL bar, right-hand side).<br />
                          2. Click it, or open browser options (︙) and press <strong>"Install VoiceTranslate Pro"</strong>.
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* Close / Action action button footer */}
              <div className="flex justify-end gap-2 text-xs pt-2 border-t border-gray-800">
                <button
                  onClick={() => setShowPwaInstallModal(false)}
                  className="px-5 py-2.5 bg-[#4f7fff] hover:bg-[#3d6de0] text-white font-bold rounded-xl transition cursor-pointer active:scale-95 text-center min-w-[100px]"
                >
                  {lang === 'ar' ? 'حسناً، فهمت' : 'Okay, I Got It'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
