import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

export const isConfigured =
  /^https?:\/\/\S+$/.test(supabaseUrl) &&
  !supabaseUrl.includes('YOUR-PROJECT') &&
  supabaseAnonKey.length > 20 &&
  supabaseAnonKey !== 'your-anon-key'

export const supabase: SupabaseClient = isConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : (createClient('https://not-configured.invalid', 'x', {
      auth: { persistSession: false },
    }) as SupabaseClient)
