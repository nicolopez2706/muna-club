import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** null when the project is not configured yet: the app then runs in demo mode (localStorage). */
export const supabase: SupabaseClient | null =
  url && key && !url.includes('xxxxxxxx') ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null

export const DEMO_MODE = !supabase

/** Set when the user arrives from a "reset password" email; Account then asks for a new password. */
export const RECOVERY_KEY = 'muna-recovery'
if (typeof location !== 'undefined' && /type=recovery/.test(location.hash + location.search)) sessionStorage.setItem(RECOVERY_KEY, '1')
supabase?.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY') sessionStorage.setItem(RECOVERY_KEY, '1')
})
