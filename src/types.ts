/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum SubscriptionStatus {
  TRIALING = 'trialing',
  PAID = 'paid',
  EXPIRED = 'expired',
}

export interface UserSubscription {
  visitorId: string;
  firstVisitedAt: string; // ISO date string
  paymentStatus: SubscriptionStatus;
  paidUntil?: string; // ISO date string if paid
}

export interface ActivityLog {
  id?: string;
  visitorId: string;
  eventType: 'visit' | 'translation' | 'mic_record' | 'payment_simulate' | 'admin_login' | 'logout';
  timestamp: string; // ISO string
  languagePair?: string; // e.g. "English -> Arabic"
  characterCount?: number;
  userAgent: string;
}

export interface Language {
  code: string;
  label: string;
  nativeSign?: string;
}

export const LANGUAGES: Language[] = [
  { code: 'auto', label: '🔍 كشف تلقائي / Auto Detect' },
  { code: 'Arabic', label: '🇸🇦 العربية (Arabic)', nativeSign: 'ar' },
  { code: 'English', label: '🇬🇧 English (English)', nativeSign: 'en' },
  { code: 'French', label: '🇫🇷 Français (French)', nativeSign: 'fr' },
  { code: 'Spanish', label: '🇪🇸 Español (Spanish)', nativeSign: 'es' },
  { code: 'German', label: '🇩🇪 Deutsch (German)', nativeSign: 'de' },
  { code: 'Italian', label: '🇮🇹 Italiano (Italian)', nativeSign: 'it' },
  { code: 'Portuguese', label: '🇧🇷 Português (Portuguese)', nativeSign: 'pt' },
  { code: 'Russian', label: '🇷🇺 Русский (Russian)', nativeSign: 'ru' },
  { code: 'Chinese (Simplified)', label: '🇨🇳 中文 (简体) (Simplified Chinese)', nativeSign: 'zh' },
  { code: 'Chinese (Traditional)', label: '🇹🇼 中文 (繁體) (Traditional Chinese)', nativeSign: 'zh-TW' },
  { code: 'Japanese', label: '🇯🇵 日本語 (Japanese)', nativeSign: 'ja' },
  { code: 'Korean', label: '🇰🇷 한국어 (Korean)', nativeSign: 'ko' },
  { code: 'Turkish', label: '🇹🇷 Türkçe (Turkish)', nativeSign: 'tr' },
  { code: 'Persian', label: '🇮🇷 فارسی (Persian)', nativeSign: 'fa' },
  { code: 'Hebrew', label: '🇮🇱 עברית (Hebrew)', nativeSign: 'he' },
  { code: 'Hindi', label: '🇮🇳 हिन्दी (Hindi)', nativeSign: 'hi' },
  { code: 'Urdu', label: '🇵🇰 اردو (Urdu)', nativeSign: 'ur' },
  { code: 'Bengali', label: '🇧🇩 বাংলা (Bengali)', nativeSign: 'bn' },
  { code: 'Indonesian', label: '🇮🇩 Bahasa Indonesia (Indonesian)', nativeSign: 'id' },
  { code: 'Malay', label: '🇲🇾 Bahasa Melayu (Malay)', nativeSign: 'ms' },
  { code: 'Thai', label: '🇹🇭 ภาษาไทย (Thai)', nativeSign: 'th' },
  { code: 'Vietnamese', label: '🇻🇳 Tiếng Việt (Vietnamese)', nativeSign: 'vi' },
  { code: 'Dutch', label: '🇳🇱 Nederlands (Dutch)', nativeSign: 'nl' },
  { code: 'Polish', label: '🇵🇱 Polski (Polish)', nativeSign: 'pl' },
  { code: 'Swedish', label: '🇸🇪 Svenska (Swedish)', nativeSign: 'sv' },
  { code: 'Norwegian', label: '🇳🇴 Norsk (Norwegian)', nativeSign: 'no' },
  { code: 'Danish', label: '🇩🇰 Dansk (Danish)', nativeSign: 'da' },
  { code: 'Finnish', label: '🇫🇮 Suomi (Finnish)', nativeSign: 'fi' },
  { code: 'Greek', label: '🇬🇷 Ελληνικά (Greek)', nativeSign: 'el' },
  { code: 'Czech', label: '🇨🇿 Čeština (Czech)', nativeSign: 'cs' },
  { code: 'Ukrainian', label: '🇺🇦 Українська (Ukrainian)', nativeSign: 'uk' },
  { code: 'Swahili', label: '🇰🇪 Kiswahili (Swahili)', nativeSign: 'sw' },
  { code: 'Romanian', label: '🇷🇴 Română (Romanian)', nativeSign: 'ro' },
  { code: 'Hungarian', label: '🇭🇺 Magyar (Hungarian)', nativeSign: 'hu' },
  { code: 'Slovak', label: '🇸🇰 Slovenčina (Slovak)', nativeSign: 'sk' },
  { code: 'Bulgarian', label: '🇧🇬 Български (Bulgarian)', nativeSign: 'bg' },
  { code: 'Croatian', label: '🇭🇷 Hrvatski (Croatian)', nativeSign: 'hr' },
  { code: 'Serbian', label: '🇷🇸 Српски (Serbian)', nativeSign: 'sr' },
  { code: 'Slovenian', label: '🇸🇮 Slovenščina (Slovenian)', nativeSign: 'sl' },
  { code: 'Lithuanian', label: '🇱🇹 Lietuvių (Lithuanian)', nativeSign: 'lt' },
  { code: 'Latvian', label: '🇱🇻 Latviešu (Latvian)', nativeSign: 'lv' },
  { code: 'Estonian', label: '🇪🇪 Eesti (Estonian)', nativeSign: 'et' },
  { code: 'Icelandic', label: '🇮🇸 Íslenska (Icelandic)', nativeSign: 'is' },
  { code: 'Irish', label: '🇮🇪 Gaeilge (Irish)', nativeSign: 'ga' },
  { code: 'Welsh', label: '🏴󠁧󠁢󠁷󠁬󠁳󠁿 Cymraeg (Welsh)', nativeSign: 'cy' },
  { code: 'Maltese', label: '🇲🇹 Malti (Maltese)', nativeSign: 'mt' },
  { code: 'Albanian', label: '🇦🇱 Shqip (Albanian)', nativeSign: 'sq' },
  { code: 'Macedonian', label: '🇲🇰 Македонски (Macedonian)', nativeSign: 'mk' },
  { code: 'Georgian', label: '🇬🇪 ქართული (Georgian)', nativeSign: 'ka' },
  { code: 'Armenian', label: '🇦🇲 Հայერեն (Armenian)', nativeSign: 'hy' },
  { code: 'Azerbaijani', label: '🇦🇿 Azərbaycanca (Azerbaijani)', nativeSign: 'az' },
  { code: 'Kazakh', label: '🇰🇿 Қазақша (Kazakh)', nativeSign: 'kk' },
  { code: 'Uzbek', label: '🇺🇿 Oʻzbekcha (Uzbek)', nativeSign: 'uz' },
  { code: 'Kyrgyz', label: '🇰🇬 Кыргызча (Kyrgyz)', nativeSign: 'ky' },
  { code: 'Tajik', label: '🇹🇯 Тоҷикӣ (Tajik)', nativeSign: 'tg' },
  { code: 'Turkmen', label: '🇹🇲 Türkmençe (Turkmen)', nativeSign: 'tk' },
  { code: 'Mongolian', label: '🇲🇳 Монгол (Mongolian)', nativeSign: 'mn' },
  { code: 'Nepali', label: '🇳🇵 नेपाली (Nepali)', nativeSign: 'ne' },
  { code: 'Sinhala', label: '🇱🇰 සිංහල (Sinhala)', nativeSign: 'si' },
  { code: 'Tamil', label: '🇮🇳 தமிழ் (Tamil)', nativeSign: 'ta' },
  { code: 'Telugu', label: '🇮🇳 తెలుగు (Telugu)', nativeSign: 'te' },
  { code: 'Kannada', label: '🇮🇳 ಕನ್ನಡ (Kannada)', nativeSign: 'kn' },
  { code: 'Malayalam', label: '🇮🇳 മലയാളം (Malayalam)', nativeSign: 'ml' },
  { code: 'Gujarati', label: '🇮🇳 ગુજરાતી (Gujarati)', nativeSign: 'gu' },
  { code: 'Marathi', label: '🇮🇳 मराठी (Marathi)', nativeSign: 'mr' },
  { code: 'Punjabi', label: '🇮🇳 ਪੰਜਾਬੀ (Punjabi)', nativeSign: 'pa' },
  { code: 'Somali', label: '🇸🇴 Soomaali (Somali)', nativeSign: 'so' },
  { code: 'Amharic', label: '🇪🇹 አማርኛ (Amharic)', nativeSign: 'am' },
  { code: 'Zulu', label: '🇿🇦 isiZulu (Zulu)', nativeSign: 'zu' },
  { code: 'Xhosa', label: '🇿🇦 isiXhosa (Xhosa)', nativeSign: 'xh' },
  { code: 'Afrikaans', label: '🇿🇦 Afrikaans (Afrikaans)', nativeSign: 'af' },
  { code: 'Yoruba', label: '🇳🇬 Yorùbá (Yoruba)', nativeSign: 'yo' },
  { code: 'Igbo', label: '🇳🇬 Igbo (Igbo)', nativeSign: 'ig' },
  { code: 'Hausa', label: '🇳🇬 Hausa (Hausa)', nativeSign: 'ha' },
  { code: 'Filipino', label: '🇵🇭 Filipino (Filipino / Tagalog)', nativeSign: 'tl' },
  { code: 'Khmer', label: '🇰🇭 ភាសាខ្មែរ (Khmer)', nativeSign: 'km' },
  { code: 'Lao', label: '🇱🇦 ພາສາລາວ (Lao)', nativeSign: 'lo' },
  { code: 'Burmese', label: '🇲🇲 မြန်မာစာ (Burmese)', nativeSign: 'my' },
  { code: 'Esperanto', label: '🕊️ Esperanto (Esperanto)', nativeSign: 'eo' },
  { code: 'Latin', label: '🏛️ Latina (Latin)', nativeSign: 'la' },
  { code: 'Basque', label: '🇪🇸 Euskara (Basque)', nativeSign: 'eu' },
  { code: 'Galician', label: '🇪🇸 Galego (Galician)', nativeSign: 'gl' },
  { code: 'Catalan', label: '🇪🇸 Català (Catalan)', nativeSign: 'ca' },
  { code: 'Kurdish', label: '☀️ کوردی (Kurdish)', nativeSign: 'ku' },
  { code: 'Pashto', label: '🇦🇫 پښتو (Pashto)', nativeSign: 'ps' },
  { code: 'Sindhi', label: '🇵🇰 سنڌي (Sindhi)', nativeSign: 'sd' },
  { code: 'Hawaiian', label: '🇺🇸 ʻŌlelo Hawaiʻi (Hawaiian)', nativeSign: 'haw' },
  { code: 'Maori', label: '🇳🇿 Te Reo Māori (Maori)', nativeSign: 'mi' },
  { code: 'Samoan', label: '🇼🇸 Gagana Samoa (Samoan)', nativeSign: 'sm' }
];
