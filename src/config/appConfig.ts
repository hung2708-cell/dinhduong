import type { FirebaseConfigData } from '../types/nutrition';

/**
 * Cấu hình mặc định cho Gemini AI & Firebase.
 * Ưu tiên đọc từ biến môi trường VITE_GEMINI_API_KEY và VITE_FIREBASE_CONFIG (nếu có).
 */
const DEFAULT_GEMINI_API_KEY = '';

const DEFAULT_FIREBASE_CONFIG: FirebaseConfigData = {
  apiKey: '[DÁN_API_KEY_FIREBASE_VÀO_ĐÂY]',
  authDomain: '[DÁN_AUTH_DOMAIN_VÀO_ĐÂY]',
  projectId: '[DÁN_PROJECT_ID_VÀO_ĐÂY]',
  storageBucket: '[DÁN_STORAGE_BUCKET_VÀO_ĐÂY]',
  messagingSenderId: '[DÁN_MESSAGING_SENDER_ID_VÀO_ĐÂY]',
  appId: '[DÁN_APP_ID_VÀO_ĐÂY]',
};

function isPlaceholder(val: string | undefined): boolean {
  if (!val) return true;
  const trimmed = val.trim();
  return !trimmed || trimmed.startsWith('[') || trimmed.startsWith('...');
}

export function getGeminiApiKey(): string {
  const envKey = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (envKey && !isPlaceholder(envKey)) {
    return envKey.trim();
  }
  return DEFAULT_GEMINI_API_KEY;
}

export function getFirebaseConfig(): FirebaseConfigData | null {
  const envRaw = import.meta.env.VITE_FIREBASE_CONFIG as string | undefined;
  if (envRaw && envRaw.trim()) {
    try {
      const parsed = JSON.parse(envRaw) as FirebaseConfigData;
      if (parsed?.apiKey && !isPlaceholder(parsed.apiKey)) {
        return parsed;
      }
    } catch {
      // Ignore malformed env JSON and fall back to default
    }
  }

  if (
    !isPlaceholder(DEFAULT_FIREBASE_CONFIG.apiKey) &&
    !isPlaceholder(DEFAULT_FIREBASE_CONFIG.projectId)
  ) {
    return DEFAULT_FIREBASE_CONFIG;
  }

  return null;
}
