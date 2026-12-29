import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, OWNER_PHONE } from './env'

// Yehja store backend (Supabase). The publishable key is designed to be embedded
// in frontend code — data protection is enforced by row-level security policies.
// URL/key come exclusively from validated VITE_* env vars (see ./env); there is NO
// fallback to any hard-coded project. Missing/invalid config stops the app at load.
export { OWNER_PHONE }

export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    storageKey: 'yehja-otp-session',
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
