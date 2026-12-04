const env = import.meta.env

export const SUPABASE_URL = (env.VITE_SUPABASE_URL as string | undefined)?.trim() || ''
export const SUPABASE_ANON_KEY = (env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || ''
/** TMDB proxy endpoint. Defaults to the `tmdb` edge function on the configured Supabase instance. */
export const TMDB_PROXY_URL =
  (env.VITE_TMDB_PROXY_URL as string | undefined)?.trim() || (SUPABASE_URL ? `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/tmdb` : '')
/** Google Places proxy endpoint. Defaults to the `places` edge function on the configured Supabase instance. */
export const PLACES_PROXY_URL =
  (env.VITE_PLACES_PROXY_URL as string | undefined)?.trim() || (SUPABASE_URL ? `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/places` : '')
export const TMDB_DIRECT_TOKEN = (env.VITE_TMDB_READ_TOKEN as string | undefined)?.trim() || ''

/**
 * Sign-in uses usernames. Supabase Auth needs an email, so `alex` is stored as `alex@<this domain>`.
 * Use a domain that can never receive mail (`.invalid` is reserved for exactly that), so a
 * password-reset request can't send a link to a real inbox.
 */
export const LOGIN_EMAIL_DOMAIN = (env.VITE_LOGIN_EMAIL_DOMAIN as string | undefined)?.trim() || 'our-space.invalid'

/** Without Supabase settings the app runs as a self-contained demo stored in this browser. */
export const DEMO_MODE = !SUPABASE_URL || !SUPABASE_ANON_KEY
