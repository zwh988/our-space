import type { PlaceDetails } from '../lib/places'

/**
 * Made-up places standing in for Google Maps in demo mode, so search, details and the
 * photo gallery can be tried without a Google key. Photos are drawn inline.
 */

function demoPhoto(hue: number, label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 45% 78%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 40% 58%)"/></linearGradient></defs>
<rect width="800" height="600" fill="url(#g)"/>
<circle cx="400" cy="320" r="170" fill="hsl(${hue} 30% 96%)"/><circle cx="400" cy="320" r="120" fill="hsl(${(hue + 20) % 360} 55% 70%)"/>
<circle cx="350" cy="290" r="28" fill="hsl(${(hue + 180) % 360} 45% 55%)"/><circle cx="445" cy="345" r="22" fill="hsl(${(hue + 90) % 360} 50% 60%)"/>
<text x="400" y="560" font-family="sans-serif" font-size="28" text-anchor="middle" fill="rgba(0,0,0,.45)">${label} · demo photo</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const photos = (hue: number, name: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({
    name: demoPhoto((hue + i * 25) % 360, name),
    attributions: [{ displayName: ['Mika T.', 'Jordan P.', 'Lee R.', 'Sasha K.', 'Robin O.'][i % 5], uri: null }],
  }))

const week = (open: string, close: string, closedDay?: string) =>
  ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => (d === closedDay ? `${d}: Closed` : `${d}: ${open} – ${close}`))

const base = (p: Partial<PlaceDetails> & Pick<PlaceDetails, 'placeId' | 'name'>): PlaceDetails => ({
  address: null,
  area: null,
  mapsUri: null,
  website: null,
  phone: null,
  rating: null,
  ratingCount: null,
  priceLevel: null,
  typeLabel: null,
  closed: null,
  openNow: null,
  hours: [],
  photos: [],
  ...p,
})

// Built inside a pure call so bundlers can drop it from builds that never use it.
export const DEMO_PLACE_DETAILS: PlaceDetails[] = /* @__PURE__ */ (() => [
  base({
    placeId: 'demo-place-ramen',
    name: 'Noodle Lantern',
    address: '12 Harbour Lane, Old Town',
    area: 'Old Town',
    rating: 4.6,
    ratingCount: 1284,
    priceLevel: 2,
    typeLabel: 'Ramen Restaurant',
    openNow: true,
    phone: '01234 567890',
    hours: week('11:30 AM', '10:00 PM', 'Monday'),
    photos: photos(20, 'Noodle Lantern', 5),
  }),
  base({
    placeId: 'demo-place-pizza',
    name: 'Forno Piccolo',
    address: '3 Mill Street, Riverside',
    area: 'Riverside',
    rating: 4.4,
    ratingCount: 812,
    priceLevel: 2,
    typeLabel: 'Pizza Restaurant',
    openNow: false,
    website: 'https://example.com/forno',
    hours: week('5:00 PM', '11:00 PM'),
    photos: photos(5, 'Forno Piccolo', 4),
  }),
  base({
    placeId: 'demo-place-cafe',
    name: 'The Paper Crane Café',
    address: '88 Garden Road, Northfield',
    area: 'Northfield',
    rating: 4.7,
    ratingCount: 356,
    priceLevel: 1,
    typeLabel: 'Cafe',
    openNow: true,
    hours: week('8:00 AM', '5:00 PM'),
    photos: photos(140, 'Paper Crane', 3),
  }),
  base({
    placeId: 'demo-place-thai',
    name: 'Little Basil',
    address: '41 Station Parade, Eastgate',
    area: 'Eastgate',
    rating: 4.3,
    ratingCount: 594,
    priceLevel: 2,
    typeLabel: 'Thai Restaurant',
    openNow: true,
    hours: week('12:00 PM', '10:30 PM', 'Tuesday'),
    photos: photos(90, 'Little Basil', 4),
  }),
  base({
    placeId: 'demo-place-tapas',
    name: 'Casa Azul Tapas',
    address: '7 Market Square, Old Town',
    area: 'Old Town',
    rating: 4.5,
    ratingCount: 1023,
    priceLevel: 3,
    typeLabel: 'Spanish Restaurant',
    openNow: false,
    hours: week('6:00 PM', '12:00 AM', 'Sunday'),
    photos: photos(210, 'Casa Azul', 5),
  }),
  base({
    placeId: 'demo-place-bakery',
    name: 'Crumb & Co.',
    address: '15 Baker Row, Riverside',
    area: 'Riverside',
    rating: 4.8,
    ratingCount: 221,
    priceLevel: 1,
    typeLabel: 'Bakery',
    openNow: true,
    hours: week('7:00 AM', '3:00 PM', 'Monday'),
    photos: photos(35, 'Crumb & Co.', 3),
  }),
  base({
    placeId: 'demo-place-steak',
    name: 'Ember Grill House',
    address: '200 Quay Street, Docklands',
    area: 'Docklands',
    rating: 4.2,
    ratingCount: 1490,
    priceLevel: 4,
    typeLabel: 'Steak House',
    openNow: true,
    hours: week('5:30 PM', '11:00 PM'),
    photos: photos(0, 'Ember Grill', 4),
  }),
  base({
    placeId: 'demo-place-dumpling',
    name: 'Golden Fold Dumplings',
    address: '9 Lantern Street, Chinatown',
    area: 'Chinatown',
    rating: 4.4,
    ratingCount: 2034,
    priceLevel: 1,
    typeLabel: 'Chinese Restaurant',
    closed: 'temporarily',
    hours: week('11:00 AM', '9:30 PM'),
    photos: photos(50, 'Golden Fold', 2),
  }),
])()
