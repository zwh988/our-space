// Supabase Edge Function: a narrow, read-only proxy to the Google Places API (New).
// Keeps the Google key server-side. Deploy with:
//   supabase secrets set GOOGLE_MAPS_API_KEY=<key restricted to "Places API (New)">
//   supabase functions deploy places
// Like `tmdb`, it also checks for a real signed-in user, since the gateway's JWT check
// accepts the public publishable key.
//
// Google's terms: only place IDs may be stored. Responses here are marked no-store,
// and the app keeps them in memory only.

const API = 'https://places.googleapis.com/v1'

// Fixed field lists, so each call stays in a known pricing tier.
const DETAIL_FIELDS = [
  'id',
  'displayName',
  'formattedAddress',
  'shortFormattedAddress',
  'addressComponents',
  'googleMapsUri',
  'websiteUri',
  'nationalPhoneNumber',
  'internationalPhoneNumber',
  'rating',
  'userRatingCount',
  'priceLevel',
  'primaryTypeDisplayName',
  'businessStatus',
  'currentOpeningHours',
  'regularOpeningHours',
  'photos',
].join(',')

const PLACE_ID = /^[A-Za-z0-9_-]{10,300}$/
const PHOTO_NAME = /^places\/[A-Za-z0-9_-]{10,300}\/photos\/[A-Za-z0-9_-]{10,1000}$/
const SESSION = /^[A-Za-z0-9_-]{8,64}$/

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

type Body = { action?: string; input?: string; sessionToken?: string; placeId?: string; name?: string; maxWidth?: number }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  if (!(await isSignedIn(req))) return json({ error: 'sign in required' }, 401)

  const key = Deno.env.get('GOOGLE_MAPS_API_KEY')
  if (!key) return json({ error: 'GOOGLE_MAPS_API_KEY is not configured' }, 500)

  let body: Body
  try {
    body = await req.json()
  } catch {
    return json({ error: 'invalid body' }, 400)
  }
  const session = body.sessionToken && SESSION.test(body.sessionToken) ? body.sessionToken : undefined
  const headers = { 'X-Goog-Api-Key': key, 'Content-Type': 'application/json' }

  switch (body.action) {
    case 'autocomplete': {
      const input = String(body.input ?? '').trim().slice(0, 120)
      if (!input) return json({ suggestions: [] })
      const res = await fetch(`${API}/places:autocomplete`, {
        method: 'POST',
        headers: {
          ...headers,
          'X-Goog-FieldMask':
            'suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat,suggestions.placePrediction.types',
        },
        body: JSON.stringify({ input, sessionToken: session, languageCode: 'en' }),
      })
      return relay(res)
    }
    case 'details': {
      const id = String(body.placeId ?? '')
      if (!PLACE_ID.test(id)) return json({ error: 'bad place id' }, 400)
      const url = new URL(`${API}/places/${id}`)
      url.searchParams.set('languageCode', 'en')
      if (session) url.searchParams.set('sessionToken', session) // ends the autocomplete session
      const res = await fetch(url, { headers: { ...headers, 'X-Goog-FieldMask': DETAIL_FIELDS } })
      return relay(res)
    }
    case 'photo': {
      const name = String(body.name ?? '')
      if (!PHOTO_NAME.test(name)) return json({ error: 'bad photo name' }, 400)
      const width = Math.min(1600, Math.max(100, Math.round(Number(body.maxWidth) || 800)))
      const url = new URL(`${API}/${name}/media`)
      url.searchParams.set('maxWidthPx', String(width))
      url.searchParams.set('skipHttpRedirect', 'true') // returns { photoUri } instead of the image bytes
      const res = await fetch(url, { headers: { 'X-Goog-Api-Key': key } })
      return relay(res)
    }
    default:
      return json({ error: 'unknown action' }, 400)
  }
})

async function relay(res: Response) {
  const text = await res.text()
  return new Response(text, { status: res.status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}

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
