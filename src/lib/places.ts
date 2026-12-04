import { DEMO_MODE, GOOGLE_PLACES, PLACES_PROXY_URL } from './config'
import { backend } from '../data/backend'
import { DEMO_PLACE_DETAILS } from '../data/demoPlaces'

/**
 * Google Places, through our `places` proxy (or the offline demo catalogue).
 * Google's terms allow storing only the place ID, so everything here is kept in memory
 * for the current visit and never written to the database or localStorage.
 */

export interface PlaceSuggestion {
  placeId: string
  main: string
  secondary: string
}

export interface PlacePhotoRef {
  name: string
  attributions: { displayName: string; uri: string | null }[]
}

export interface PlaceDetails {
  placeId: string
  name: string
  address: string | null
  area: string | null
  mapsUri: string | null
  website: string | null
  phone: string | null
  /** Google's own 1–5 star average, shown as Google's number (never mixed with our tiers). */
  rating: number | null
  ratingCount: number | null
  priceLevel: number | null
  typeLabel: string | null
  closed: 'temporarily' | 'permanently' | null
  openNow: boolean | null
  hours: string[]
  photos: PlacePhotoRef[]
}

/** Whether Google search and live details are switched on for this build (VITE_GOOGLE_PLACES). */
export const googlePlacesEnabled = GOOGLE_PLACES

export const placesSource = (): 'proxy' | 'demo' => (DEMO_MODE ? 'demo' : 'proxy')

/** Groups autocomplete calls with the details call that follows, which Google bills as one session. */
export function newSessionToken(): string {
  return (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^A-Za-z0-9_-]/g, '')
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  if (!PLACES_PROXY_URL) throw new Error('Place search is not configured')
  const res = await fetch(PLACES_PROXY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await backend.authHeaders()) },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(res.status === 401 ? 'Please sign in again' : 'Google Maps is unavailable right now')
  return res.json() as Promise<T>
}

export async function searchPlaces(input: string, sessionToken: string): Promise<PlaceSuggestion[]> {
  const q = input.trim()
  if (!q) return []
  if (placesSource() === 'demo') {
    const needle = q.toLowerCase()
    return DEMO_PLACE_DETAILS.filter((p) => `${p.name} ${p.typeLabel} ${p.area}`.toLowerCase().includes(needle)).map((p) => ({
      placeId: p.placeId,
      main: p.name,
      secondary: p.address ?? '',
    }))
  }
  type Raw = { suggestions?: { placePrediction?: { placeId: string; structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } } } }[] }
  const raw = await call<Raw>({ action: 'autocomplete', input: q, sessionToken })
  return (raw.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter((p): p is NonNullable<typeof p> => !!p?.placeId)
    .map((p) => ({ placeId: p.placeId, main: p.structuredFormat?.mainText?.text ?? '', secondary: p.structuredFormat?.secondaryText?.text ?? '' }))
}

const details = new Map<string, Promise<PlaceDetails>>()

export function placeDetails(placeId: string, sessionToken?: string): Promise<PlaceDetails> {
  let p = details.get(placeId)
  if (!p) {
    p = loadDetails(placeId, sessionToken).catch((e) => {
      details.delete(placeId)
      throw e
    })
    details.set(placeId, p)
  }
  return p
}

async function loadDetails(placeId: string, sessionToken?: string): Promise<PlaceDetails> {
  if (placesSource() === 'demo') {
    await new Promise((r) => setTimeout(r, 200))
    const d = DEMO_PLACE_DETAILS.find((x) => x.placeId === placeId)
    if (!d) throw new Error('Place not found')
    return d
  }
  return toDetails(await call<RawPlace>({ action: 'details', placeId, sessionToken }))
}

const photoUris = new Map<string, Promise<string>>()

/** A displayable URL for one of Google's photos. Each one is a billed request, so ask only for what's shown. */
export function placePhotoUrl(ref: PlacePhotoRef, maxWidth = 800): Promise<string> {
  if (placesSource() === 'demo') return Promise.resolve(ref.name) // demo photos are inline images
  const key = `${ref.name}@${maxWidth}`
  let p = photoUris.get(key)
  if (!p) {
    p = call<{ photoUri?: string }>({ action: 'photo', name: ref.name, maxWidth }).then((r) => {
      if (!r.photoUri) throw new Error('No photo')
      return r.photoUri
    })
    p.catch(() => photoUris.delete(key))
    photoUris.set(key, p)
  }
  return p
}

/** Free links that open Google Maps (the app on phones and tablets). No API call. */
export function mapsLink(place: { name: string; area?: string | null; googlePlaceId?: string | null }, mapsUri?: string | null): string {
  if (mapsUri) return mapsUri
  const u = new URL('https://www.google.com/maps/search/')
  u.searchParams.set('api', '1')
  u.searchParams.set('query', [place.name, place.area].filter(Boolean).join(', '))
  if (place.googlePlaceId) u.searchParams.set('query_place_id', place.googlePlaceId)
  return u.toString()
}

export function directionsLink(place: { name: string; area?: string | null; googlePlaceId?: string | null }): string {
  const u = new URL('https://www.google.com/maps/dir/')
  u.searchParams.set('api', '1')
  u.searchParams.set('destination', [place.name, place.area].filter(Boolean).join(', '))
  if (place.googlePlaceId) u.searchParams.set('destination_place_id', place.googlePlaceId)
  return u.toString()
}

/** "Ramen Restaurant" → "Ramen"; "Cafe" stays "Cafe". A suggestion for our own cuisine field. */
export function cuisineFromType(label: string | null): string | null {
  if (!label) return null
  const short = label.replace(/\s+Restaurant$/i, '').trim()
  return short || label
}

interface RawPlace {
  id: string
  displayName?: { text: string }
  formattedAddress?: string
  shortFormattedAddress?: string
  addressComponents?: { longText: string; types: string[] }[]
  googleMapsUri?: string
  websiteUri?: string
  nationalPhoneNumber?: string
  internationalPhoneNumber?: string
  rating?: number
  userRatingCount?: number
  priceLevel?: string
  primaryTypeDisplayName?: { text: string }
  businessStatus?: string
  currentOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] }
  regularOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] }
  photos?: { name: string; authorAttributions?: { displayName?: string; uri?: string }[] }[]
}

const PRICE: Record<string, number> = {
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
}

function toDetails(r: RawPlace): PlaceDetails {
  const comp = (t: string) => r.addressComponents?.find((c) => c.types.includes(t))?.longText
  const local = comp('neighborhood') ?? comp('sublocality_level_1') ?? comp('sublocality')
  const town = comp('locality') ?? comp('postal_town')
  const hours = r.currentOpeningHours ?? r.regularOpeningHours
  return {
    placeId: r.id,
    name: r.displayName?.text ?? 'Unnamed place',
    address: r.formattedAddress ?? r.shortFormattedAddress ?? null,
    area: [local, town].filter((x, i, a) => x && a.indexOf(x) === i).join(', ') || null,
    mapsUri: r.googleMapsUri ?? null,
    website: r.websiteUri ?? null,
    phone: r.nationalPhoneNumber ?? r.internationalPhoneNumber ?? null,
    rating: typeof r.rating === 'number' ? r.rating : null,
    ratingCount: r.userRatingCount ?? null,
    priceLevel: r.priceLevel ? (PRICE[r.priceLevel] ?? null) : null,
    typeLabel: r.primaryTypeDisplayName?.text ?? null,
    closed: r.businessStatus === 'CLOSED_PERMANENTLY' ? 'permanently' : r.businessStatus === 'CLOSED_TEMPORARILY' ? 'temporarily' : null,
    openNow: typeof r.currentOpeningHours?.openNow === 'boolean' ? r.currentOpeningHours.openNow : null,
    hours: hours?.weekdayDescriptions ?? [],
    photos: (r.photos ?? []).map((p) => ({
      name: p.name,
      attributions: (p.authorAttributions ?? []).map((a) => ({ displayName: a.displayName ?? 'Google user', uri: a.uri ?? null })),
    })),
  }
}
