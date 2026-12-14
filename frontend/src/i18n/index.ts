// i18n framework — fully on-device. Locale JSON files are bundled with the
// app; no translation API, no network call, document content never leaves
// the device. Default language is English. The user picks their mother
// tongue in the language picker; the choice is saved on this device only
// (localStorage) and never auto-switched from the device locale.
//
// ADD A NEW LANGUAGE (any of the world's languages):
//   1. Copy locales/en.json to locales/<code>.json (BCP-47 code, e.g. fr,
//      pt-BR, zh-Hant) and translate the values. Keep the keys and the
//      {placeholders} exactly as they are.
//   2. Import it below and add one line to LOCALES + LANGUAGES.
//   3. If it is right-to-left, add its base code to RTL_CODES.
// Missing keys fall back to English automatically, so a partial
// translation still works.
import en from './locales/en.json';
import hi from './locales/hi.json';
import mr from './locales/mr.json';
import ar from './locales/ar.json';
import ur from './locales/ur.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import de from './locales/de.json';
import pt from './locales/pt.json';
import ru from './locales/ru.json';
import zh from './locales/zh.json';
import ja from './locales/ja.json';
import ko from './locales/ko.json';
import bn from './locales/bn.json';
import ta from './locales/ta.json';
import te from './locales/te.json';
import kn from './locales/kn.json';
import ml from './locales/ml.json';
import gu from './locales/gu.json';
import pa from './locales/pa.json';

export type MessageKey = keyof typeof en;
type Messages = Partial<Record<MessageKey, string>>;

export const LOCALES: Record<string, Messages> = {
  en, hi, mr, ar, ur, es, fr, de, pt, ru, zh, ja, ko, bn, ta, te, kn, ml, gu, pa,
};

/** Picker list: code + name in its own language (mother tongue). */
export const LANGUAGES: { code: string; nativeName: string; englishName: string }[] = [
  { code: 'en', nativeName: 'English', englishName: 'English' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi' },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic' },
  { code: 'ur', nativeName: 'اردو', englishName: 'Urdu' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish' },
  { code: 'fr', nativeName: 'Français', englishName: 'French' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese' },
  { code: 'ru', nativeName: 'Русский', englishName: 'Russian' },
  { code: 'zh', nativeName: '简体中文', englishName: 'Chinese (Simplified)' },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese' },
  { code: 'ko', nativeName: '한국어', englishName: 'Korean' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada' },
  { code: 'ml', nativeName: 'മലയാളം', englishName: 'Malayalam' },
  { code: 'gu', nativeName: 'ગુજરાતી', englishName: 'Gujarati' },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi' },
];

const RTL_CODES = new Set(['ar', 'ur', 'fa', 'he', 'ps', 'sd', 'ug', 'yi']);
export const isRtl = (code: string) => RTL_CODES.has(code.split('-')[0].toLowerCase());
export const dirFor = (code: string): 'rtl' | 'ltr' => (isRtl(code) ? 'rtl' : 'ltr');

export const DEFAULT_LANGUAGE = 'en'; // English by default, always.
const STORAGE_KEY = 'vaultfind-language';

/** Saved choice on this device, else English. Never device-locale based. */
export function initialLanguage(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && LOCALES[saved]) return saved;
  } catch { /* storage unavailable: fall through to English */ }
  return DEFAULT_LANGUAGE;
}

export function saveLanguage(code: string): void {
  try { localStorage.setItem(STORAGE_KEY, code); } catch { /* choice just won't persist */ }
}

/** Apply lang + dir to the document (RTL flips layout for ar/ur/...). */
export function applyLanguage(code: string): void {
  document.documentElement.lang = code;
  document.documentElement.dir = dirFor(code);
}

export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

export function makeTranslate(code: string): Translate {
  const messages = LOCALES[code] ?? en;
  return (key, vars) => {
    let text = messages[key] ?? en[key] ?? key; // English fallback
    if (vars) for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
    return text;
  };
}

/** Built-in category names (stored in English in records) -> locale key. */
export const CATEGORY_KEYS: Record<string, MessageKey> = {
  'Government': 'catGovernment', 'Medical': 'catMedical', 'Personal': 'catPersonal',
  'Finance & Banking': 'catFinance', 'Education': 'catEducation',
  'Work & Employment': 'catWork', 'Property & Home': 'catProperty',
  'Travel': 'catTravel', 'Vehicle': 'catVehicle', 'Insurance': 'catInsurance',
  'Legal': 'catLegal', 'Family': 'catFamily', 'Other': 'catOther',
};
/** Display label for a stored category; custom categories show as typed. */
export const categoryLabel = (t: Translate, name: string): string =>
  CATEGORY_KEYS[name] ? t(CATEGORY_KEYS[name]) : name;

/**
 * Errors thrown by store/parse carry an i18n key: Error('i18n:errWrongPass').
 * Translate those for display; pass anything else through unchanged.
 */
export function localizeError(t: Translate, message: string): string {
  if (message.startsWith('i18n:')) {
    const key = message.slice(5) as MessageKey;
    if (key in en) return t(key);
  }
  return message;
}
