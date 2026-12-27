import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Yehja store backend (Supabase). The publishable key is designed to be embedded
// in frontend code — data protection is enforced by row-level security policies.
const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? 'https://mxoklchpsqhkzanaxcxt.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ?? 'sb_publishable_csnCl2deJ7IxM1HlTaVMFg_x2JDuN3p'


export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    storageKey: 'yehja-otp-session',
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
