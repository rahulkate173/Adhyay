import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';

// Load .env from project root when present (never overrides Vercel env vars)
const rootEnv = path.resolve(process.cwd(), '.env');
if (fs.existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv, override: false });
}

export interface LanguageMeta {
  code: string;
  name: string;
  native_name: string;
  speaker: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'en-IN', name: 'English (India)', native_name: 'English', speaker: 'aparna_en_edtech' },
  { code: 'hi-IN', name: 'Hindi', native_name: 'हिन्दी', speaker: 'ritu_hi_edtech' },
  { code: 'mr-IN', name: 'Marathi', native_name: 'मराठी', speaker: 'ishita_mr_conversational' },
  { code: 'ta-IN', name: 'Tamil', native_name: 'தமிழ்', speaker: 'gokul_ta_narration' },
  { code: 'te-IN', name: 'Telugu', native_name: 'తెలుగు', speaker: 'kavitha_te_conversation' },
  { code: 'kn-IN', name: 'Kannada', native_name: 'ಕನ್ನಡ', speaker: 'chaitra_kn_conversation' },
  { code: 'ml-IN', name: 'Malayalam', native_name: 'മലയാളം', speaker: 'ritu' },
  { code: 'bn-IN', name: 'Bengali', native_name: 'বাংলা', speaker: 'roopa_bn_conversational' },
  { code: 'gu-IN', name: 'Gujarati', native_name: 'ગુજરાતી', speaker: 'ritu' },
  { code: 'pa-IN', name: 'Punjabi', native_name: 'ਪੰਜਾਬੀ', speaker: 'anand_pa_conversation' },
  { code: 'od-IN', name: 'Odia', native_name: 'ଓଡ଼ିଆ', speaker: 'ritu' },
];

export const LANGUAGE_MAP: Record<string, LanguageMeta> = Object.fromEntries(
  SUPPORTED_LANGUAGES.map((l) => [l.code, l]),
);

export function getSarvamApiKey(): string {
  return (process.env.SARVAM_API_KEY || '').trim();
}

export function isSarvamConfigured(): boolean {
  const key = getSarvamApiKey();
  return Boolean(key && key !== 'your_sarvam_api_key_here');
}

export interface DatabaseConfig {
  mode: 'postgres' | 'libsql';
  url: string;
  authToken?: string;
  backendLabel: string;
}

export function getDatabaseConfig(): DatabaseConfig {
  if (process.env.TEST_DB_URL) {
    return { mode: 'libsql', url: process.env.TEST_DB_URL, backendLabel: 'sqlite-test' };
  }

  const supabasePgUrl = (
    process.env.SUPABASE_DB_URL ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    ''
  ).trim();
  if (supabasePgUrl) {
    return {
      mode: 'postgres',
      url: supabasePgUrl,
      backendLabel: 'supabase-postgres',
    };
  }

  const tursoUrl = (process.env.TURSO_DATABASE_URL || process.env.LIBSQL_URL || '').trim();
  if (tursoUrl) {
    return {
      mode: 'libsql',
      url: tursoUrl,
      authToken: (process.env.TURSO_AUTH_TOKEN || process.env.LIBSQL_AUTH_TOKEN || '').trim() || undefined,
      backendLabel: 'turso-libsql',
    };
  }

  if (process.env.VERCEL) {
    return { mode: 'libsql', url: 'file:/tmp/adhyay.db', backendLabel: 'sqlite-ephemeral-tmp' };
  }
  return {
    mode: 'libsql',
    url: `file:${path.resolve(process.cwd(), 'adhyay.db').replace(/\\/g, '/')}`,
    backendLabel: 'sqlite-local',
  };
}
