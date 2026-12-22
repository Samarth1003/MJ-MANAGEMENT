import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  ''
).trim();

const allowedEmailsRaw = (import.meta.env.VITE_ALLOWED_EMAIL || '').trim();

export const ALLOWED_EMAILS = allowedEmailsRaw
  ? allowedEmailsRaw
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  : [];

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);
export const isAuthRequired =
  isSupabaseConfigured && import.meta.env.VITE_REQUIRE_AUTH === 'true';

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function isEmailAllowed(email) {
  if (ALLOWED_EMAILS.length === 0) return true;
  if (!email) return false;
  return ALLOWED_EMAILS.includes(String(email).trim().toLowerCase());
}
