# Our Space — Product Specification

**Product type:** Private, shared Progressive Web App (PWA) for two partners
**Primary devices:** Samsung Galaxy Z Fold7 (folded + unfolded) and Apple iPad (portrait + landscape)
**Also supported:** Other phones, desktop browsers
**Future platform:** Always-on touchscreen household display
**First release focus:** Movie collection and watchlist

Revision history
- v1 — original product specification.
- v1.1 (2026-12-04) — added §13 Primary device support and §14 Hosting, portability and future self-hosting.
- v1.2 (2026-12-04) — neutral colour palette for now; watched history supports logging past viewings, with an optional date.
- v1.3 (2026-12-04) — Food places module (Google Maps search and live details; review photos).
- v1.4 (2026-12-04) — Date ideas module (idea jar, done dates with ratings and photos, optional link to a food place).

---

## 1. Product vision

A private shared space for two people to organise, enjoy and document their life together: entertainment, shared discoveries, planning and household management in one place, eventually also running on a permanently displayed touchscreen tablet.

It should feel personal, colourful and fun rather than like productivity software, while usability and reliability stay priorities.

**Core principles**
- Shared by default, with individual preferences and contributions preserved.
- Easy to use on phone, tablet and desktop.
- Functional first, decorative second.
- Personal and expressive visual identity.
- Expandable without a complete redesign.
- Private: access restricted to the two authorised users.

## 2. Scope

### First release: Movies (the only functional module)

- **Discovery:** search TMDB; show poster, title, year, genres, synopsis and other metadata; movie detail page; add to watchlist.
- **Shared watchlist:** one list for both; both add/remove; poster-grid or list view; sort and filter; random movie picker.
- **Watched history:** mark watched; shared history with watch date; revisit details and ratings. Past viewings can be logged retroactively (today / yesterday / any past date / “don’t remember”); the date can be added or changed later.
- **Individual ratings and reviews:** each person has their own tier and optional review; independent; both shown on the detail page; editable by the author only; unrated stays unrated.

**Five-tier rating system** (personal enjoyment, never converted to numbers or averaged)

| Tier | Meaning |
|---|---|
| S | Masterpiece — absolutely loved it |
| A | Excellent — really enjoyed it |
| B | Good — glad I watched it |
| C | Okay — mixed feelings |
| D | Poor — didn't enjoy it |

### Series (added after the first release)

Works like Movies, with no episode tracking (decided 2026-12-04: only whether you've finished it matters).
- **Discover:** search TMDB TV; trending series; detail shows years aired (e.g. 2019–2023 or 2021–present), number of seasons and episodes, and whether the show has ended, been cancelled or is still running.
- **Watchlist:** the same shared list, filters and random picker as movies. "Shortest first" becomes "Fewest episodes"; there's no length filter.
- **Finished:** the series' version of Watched. It records when you finished the show (date optional, can be logged retroactively), and you can finish it again for a rewatch.
- **Ratings:** one S–D tier and optional review per person for the whole show.

### Food places (added 2026-12-04)

- **Google is optional** (decision 2026-12-04): Google needs a billing account, so for now places are added by hand and Google search, details and photos are off. They come back with one build setting once billing and quota caps are set up. The rest of this section describes the module with Google on; the Maps links work either way.
- **Find:** search Google Maps (Places API) from "Add a place"; picking a result fills in name, cuisine, area and price, which you can edit. Places that aren't on Google can be added by hand.
- **To try / Visited:** a place is "to try" until you log a visit. Visits work like viewings: repeats allowed, date optional (Today / Yesterday / Pick a date / Don't remember), editable later. You can mark a place as already visited when adding it.
- **Detail:** live from Google (needs a connection): up to 5 of Google's photos with each photographer credited, address, phone, website, opening hours, open now, and Google's star rating shown as Google's own number. "Open in Google Maps" and "Directions" links. Your own notes.
- **Ratings:** one S–D tier, optional review and up to 4 of your own photos per person. Only the author edits their own.
- **Lists:** filters by cuisine, area, price, who added it, and "needs my rating"; sort by added date, name, price, last visit or either person's tier; a random "Where should we eat?" picker.
- Google's terms allow storing only the place ID; everything else from Google is fetched live and not kept. Our own fields, visits, ratings and photos are stored and work offline (photos need a connection the first time).

### Date ideas (added 2026-12-04)

- **The jar:** ideas either of you adds, each with a title and optional category (suggestions: Outdoors, At home, Food & drink, Culture, Adventure, Cosy, or your own), cost (Free, $, $$, $$$), time needed (an hour or two, an evening, a whole day, a weekend), a web link, notes, and optionally one of your Food places.
- **In the jar / Done:** an idea stays in the jar until you mark it done. Like visits, repeats are allowed and the date is optional. You can mark an idea as already done when adding it. There's no scheduling for a specific day (that belongs to the future Calendar).
- **Ratings:** once done, one S–D tier, optional review and up to 4 of your own photos per person.
- **Lists:** jar filters by category, cost, time and who added it; Done filters by category and "needs my rating"; sorts by added date, title, cost, time, last done or either person's tier. A "Pick from the jar" picker, also on Home as "Date night?".
- No starter ideas are preloaded.

### Future modules: placeholders only

Visible in navigation / module overview with a consistent "planned" treatment and a short description; no half-built database tables.

| Module | Intended functionality |
|---|---|
| Calendar | Shared events and reminders |
| Tasks | Shared to-dos and household reminders |
| Expenses | Spending, payer, splitting, balances |
| Budgets | Monthly and renovation budgets |
| Memories | Photos, milestones, shared experiences |

## 3. Users, accounts and permissions

- Exactly two initial users, each with an individual account, sharing one household space.
- Both can add and edit shared movie records; each edits only their own rating and review.
- Authentication is required for all private data.
- The data model separates shared records from user-specific contributions, and must not assume everything will always be visible to both (future private notes, gift planning).

## 4. Navigation

Conventional app navigation (no virtual-house navigation):

1. **Home** — overview, recent movies, shortcuts, upcoming features.
2. **Watch** — a Movies / Series switch, then Discover · Watchlist · Watched (Finished for series).
3. **Explore** — Food places and Date ideas (live); future memories.
4. **Plans** — future calendar and tasks.
5. **Household** — future expenses, budgets, household management.

The home screen must be useful before future modules exist.

## 5. Visual identity

Life-simulation game charm + digital scrapbook personality: colourful, playful, friendly; pixel art, hand-drawn and compatible asset styles; lightly game-inspired without becoming a game. Underneath: a modern readable UI, rounded cards, clear groupings, colourful accents balanced by neutral space, consistent iconography and typography. Artwork never interferes with reading or interacting.

Optional light game elements (not required for release 1): avatars, small animations, stickers/collectibles, seasonal themes, profile customisation.

Future wall display: same identity, its own glanceable layout (calendar, reminders, suggestions, rotating photos, large touch controls).

## 6. Art and asset checklist (summary)

| Priority | Asset group |
|---|---|
| P0 — Launch | Logo, app icon, two avatars, movie empty states, S–D rating badges, core icons |
| P1 — Polish | Scrapbook stickers, textures, movie header artwork, extra illustrations |
| P2 — Later | Seasonal themes, collectibles, animations, future-module illustrations |
| P3 — Wall display | Dashboard artwork, idle screen, tablet-specific assets |

Build a small style guide and reusable asset library first; consistent dimensions, transparent backgrounds, vector interface icons. Posters and metadata come from TMDB.

## 7. Technical architecture

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript + Vite, CSS |
| Place search and details | Google Places API (New), through a server-side proxy |
| Backend | Supabase (PostgreSQL, Auth, Realtime, Edge Functions) — managed now, self-hostable later (§14) |
| Movie metadata | TMDB API |
| Hosting | GitHub Pages, deployed by GitHub Actions |
| App format | PWA |

- Frontend and backend are separated; all backend access goes through one data-access layer (§14).
- Row Level Security on every table; only the household's members can access its records.
- TMDB credentials are not shipped to the browser in production; a small server-side proxy holds them.
- Movie metadata is copied into the database when added, so saved movies work when TMDB is down.
- PWA: installable on Android and iOS/iPadOS, cached app shell, sensible offline handling (saved data readable offline; writes need a connection and are refused clearly when offline), visible connection/sync status.

## 8. Data model (release 1)

Household · Household members (user, display name, avatar) · Movies (one per household per TMDB id, with copied metadata) · Watchlist entries · Watched records (one per viewing, so rewatches are allowed) · Movie ratings (one per user per movie, tier + optional review, updated in place).

Food places: Food places (household's own fields + optional Google place ID) · Food visits (one per visit, date optional) · Food ratings (one per user per place: tier, optional review, up to 4 photo paths) · review photos in a private storage bucket.

## 9. Milestones

1. **Foundation** — project, Supabase, auth, household membership and access rules, responsive navigation and visual foundations.
2. **Movies** — TMDB search, details, watchlist, watched history, ratings and reviews, filters and sorting, random picker.
3. **Polish** — empty/loading/error states, responsive refinement, two-account sync testing, device testing (Fold7, iPad, desktop), PWA install.
4. **Series** — done (2026-12-04).
4b. **Food places** — built (2026-12-04).
5. **Expansion** — further modules, wall-display mode, customisation, notifications/integrations.

## 10. Out of scope for release 1

Series tracking, restaurant database, calendar integration, expenses/budgets, renovation planning, memories/photos, tablet kiosk configuration, achievements/progression, social features — and (per §14) self-hosting and any managed↔self-hosted synchronisation.

## 11. Open decisions

Final name and branding · exact palette and typography (currently a neutral warm-grey palette; colourful accents may return later) · detailed filters/sorting · multiple watched dates (supported, date optional) · review media (movies: text only; food places: text + up to 4 photos) · notifications · TMDB attribution placement · manual movie-entry fallback (schema leaves room for it).

## 12. Release-1 success criteria

1. Both partners sign in independently.
2. Both access and update the same private movie collection.
3. Movies are searched and added through TMDB.
4. The shared watchlist works reliably across devices.
5. Watched movies form a shared history.
6. Each person rates and reviews independently.
7. The five tiers are displayed consistently.
8. The interface works well on the primary devices (§13) and on desktop.
9. The app installs as a PWA.
10. Future modules are visible as planned, without pretending to work.
11. Database contents can be exported, and the migrations in the repository recreate the schema from scratch (§14).

---

## 13. Primary device support

The Galaxy Z Fold7 and iPad are **primary targets**, designed for from the start — not secondary responsive variants.

**Galaxy Z Fold7**
- Folded (cover screen): compact, phone-style layout.
- Unfolded (inner screen): use the larger area — multi-column layouts and side panels (e.g. list + movie detail side by side).
- Folding/unfolding must preserve navigation, typed input, scroll context where practical, and open panels.

**iPad**
- Portrait and landscape, and Split View / Slide Over widths.
- Use the space (multi-column, side panels) rather than stretching the phone layout.
- Controls and text comfortable for touch.

**General**
- Layout is driven by available viewport width/height, never by device or user-agent detection.
- Touch-first: targets at least 44×44 px, no hover-only controls, comfortable spacing.
- No horizontal overflow or clipped content at any supported size; respect safe-area insets.
- Same functionality on every device; only the arrangement changes.
- Test on real hardware where possible, in addition to browser emulation.
- The layout system must extend to large landscape touchscreens (future household dashboard).

## 14. Hosting, portability and future self-hosting

**Now:** frontend on GitHub Pages, backend on managed Supabase.
**Later (not in scope now):** possibly a home server running self-hosted Supabase. No self-hosting or synchronisation work is to be done yet; the requirement is to avoid decisions that would make the move hard.

Requirements:
- Frontend and backend loosely coupled: the UI talks to a single data-access interface; backend specifics stay behind it.
- PostgreSQL-compatible schema; database changes only via version-controlled migrations in the repository.
- Avoid unnecessary dependence on managed-only features. Prefer features that self-hosted Supabase also provides (Postgres, GoTrue auth, Realtime, Edge Functions, Storage) and keep their use thin and replaceable.
- All configuration and credentials in environment variables (frontend build vars, CI secrets, server-side secrets); nothing environment-specific hard-coded.
- The database and any uploaded files must be exportable (the in-app export embeds review photos).
- Migration considerations are documented in `docs/ARCHITECTURE.md`.
