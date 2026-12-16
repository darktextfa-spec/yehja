import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Yehja store backend (Supabase). The publishable key is designed to be embedded
// in frontend code — data protection is enforced by row-level security policies.
const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? 'https://mxoklchpsqhkzanaxcxt.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ?? 'sb_publishable_qKX-ZfvrS-c6ZFbW8Sm6VA_6Dndzp_I'

// Owner/admin hint for the storefront UI. Real authorization must be enforced
// server-side (RLS / service role); this only toggles the admin UI.
export const OWNER_PHONE = (import.meta.env.VITE_OWNER_PHONE as string | undefined) ?? '09120000000'

export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    storageKey: 'yehja-otp-session',
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
