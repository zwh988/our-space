// Supabase Edge Function: a narrow, read-only proxy to the TMDB API.
// Keeps the TMDB read token server-side. Deploy with:
//   supabase secrets set TMDB_READ_TOKEN=<your TMDB API Read Access Token>
//   supabase functions deploy tmdb
// JWT verification is left on (the default), so only signed-in users can call it.

const TMDB = 'https://api.themoviedb.org/3'

// Only these paths may be requested.
const ALLOWED = [/^search\/(movie|tv)$/, /^(movie|tv)\/\d+$/, /^genre\/(movie|tv)\/list$/, /^trending\/(movie|tv)\/(day|week)$/]
const ALLOWED_PARAMS = new Set(['query', 'page', 'language', 'include_adult', 'year', 'first_air_date_year', 'append_to_response'])

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  // The gateway's JWT check also accepts the public publishable key, so confirm here
  // that the caller is an actual signed-in user before spending our TMDB quota.
  if (!(await isSignedIn(req))) return json({ error: 'sign in required' }, 401)

  const token = Deno.env.get('TMDB_READ_TOKEN')
  if (!token) return json({ error: 'TMDB_READ_TOKEN is not configured' }, 500)

  let body: { path?: string; params?: Record<string, string> }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'invalid body' }, 400)
  }

  const path = String(body.path ?? '')
  if (!ALLOWED.some((re) => re.test(path))) return json({ error: 'path not allowed' }, 400)

  const url = new URL(`${TMDB}/${path}`)
  for (const [k, v] of Object.entries(body.params ?? {})) {
    if (ALLOWED_PARAMS.has(k)) url.searchParams.set(k, String(v).slice(0, 200))
  }

  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
  const text = await res.text()
  return new Response(text, {
    status: res.status,
    headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
  })
})

/** True when the request carries a valid user session token (checked with the project's Auth server). */
async function isSignedIn(req: Request): Promise<boolean> {
  const auth = req.headers.get('Authorization') ?? ''
  const apikey = req.headers.get('apikey') ?? ''
  const base = Deno.env.get('SUPABASE_URL')
  if (!base || !/^Bearer\s+\S+\.\S+\.\S+$/.test(auth)) return false // must be a JWT, not a bare key
  const res = await fetch(`${base}/auth/v1/user`, { headers: { Authorization: auth, apikey } })
  if (!res.ok) return false
  const user = await res.json().catch(() => null)
  return !!user?.id && user?.role === 'authenticated'
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}
