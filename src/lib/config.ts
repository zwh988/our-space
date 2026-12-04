const env = import.meta.env

export const SUPABASE_URL = (env.VITE_SUPABASE_URL as string | undefined)?.trim() || ''
export const SUPABASE_ANON_KEY = (env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || ''
/** TMDB proxy endpoint. Defaults to the `tmdb` edge function on the configured Supabase instance. */
export const TMDB_PROXY_URL =
  (env.VITE_TMDB_PROXY_URL as string | undefined)?.trim() || (SUPABASE_URL ? `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/tmdb` : '')
export const TMDB_DIRECT_TOKEN = (env.VITE_TMDB_READ_TOKEN as string | undefined)?.trim() || ''

/** Without Supabase settings the app runs as a self-contained demo stored in this browser. */
export const DEMO_MODE = !SUPABASE_URL || !SUPABASE_ANON_KEY
