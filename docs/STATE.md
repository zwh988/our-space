# Project state

_Last updated: 2026-12-07_

## Latest changes
- **Calendar** (2026-12-05): Plans → Calendar is built, with **Month** and **Upcoming** views. The design was agreed with the owner before building. Live since 2026-12-05: migration applied by the owner with `npx supabase db push --remote`, and the site is deployed (the live bundle includes Calendar; the sign-in page loads with no console errors). Adding events signed in on the hosted project still needs checking on a device.
  - An event has a title, one date or a start and end date, all day or a start time (optional end time), a category (Us, Family & friends, Work, Travel, Birthdays, each with a colour), who it's for (both of us, me, partner), an optional place (a Maps search link) and notes. Times are wall-clock with no time zone. Repeats: every N weeks, months or years, with an optional end date; edits apply to all occurrences.
  - Month is a Monday-first grid; the chosen day's agenda sits beside it when the page is at least 760 px wide (a container query), below it otherwise. Days show titled chips from 560 px, coloured dots below that. Upcoming lists the next 60 days. Filters: for whom, category, and "Show tasks' due dates" (on by default; open tasks can be ticked there).
  - Date ideas: "Plan it" opens the event form prefilled and linked to the idea. Once a planned day has passed, the idea asks "Did you do it?" and "We did it" marks it done on that date. An idea planned for later shows "Planned for …" with a link to the calendar.
  - Home has a lazy "Coming up" card (the next 7 days); Plans has a live Calendar card; the Calendar placeholder is gone.
  - **Decision (2026-12-05): no Google/Apple calendar integration for now; a later improvement.** When it's wanted: first a read-only subscription (ICS) feed per household behind a secret URL, which Google and Apple calendars can subscribe to (one edge function); importing an external calendar from a pasted secret ICS link could follow; skip OAuth and two-way sync.
  - Schema: migration `20261205140000_calendar.sql` adds `calendar_events` (see ARCHITECTURE → Database). `npm run test:db` runs **138 checks**, all passing (19 new: RLS, membership and same-household link checks, date/time constraints, the date-idea link cleared on delete, anon).
  - Tests: `npm test` runs **57 tests**, all passing: unit tests for repeat expansion (month-end clamping, until dates, multi-day spans, skip-ahead over long ranges), the month grid, labels and the next occurrence; demo flows (add a timed event and delete it; plan a date idea, then confirm a past plan, which moves the idea to Done with that date; Home's Coming up).
  - Date helpers shared by Tasks and Calendar moved to `src/lib/days.ts` (`lib/tasks.ts` re-exports them).
  - First-load JS, gzipped (entry chunk + preloads, gzip level 9): **160.7 kB before → 161.5 kB after** (+0.8 kB: the Calendar provider and its backend methods, which Home and Plans need for their counts). The Calendar page, Home card, form and detail are separate chunks. The real build contains no sample events (checked by searching the build).
  - Export: format version 5 adds `calendar.events` (with the linked date idea's title).
  - New illustration: `public/art/illustrations/calendar.png`.
  - Fix in passing: a long title in a list (`.movie-list`, also used by Food and Dates) could widen the page past a phone screen; the list column now shrinks and the title is cut with an ellipsis.
  - Verified in demo mode at 1280 px, 375 px and 344 px: month grid and agenda side by side and stacked, month navigation and Today, Upcoming, filters and the tasks toggle, add / edit / delete, a multi-day event, repeats, the detail panel and sheet, "Plan it" and "We did it", the Home and Plans cards. No horizontal overflow on any page; no console errors after a clean reload. The export button wasn't clicked (it downloads a file).
- **Tasks** (2026-12-05): Plans → Tasks is live, with **Open** and **Done** tabs. The design was agreed with the owner before building.
  - A task has a title, notes, an optional due date, who it's for (either of us, me, partner) and an optional repeat (every N days/weeks/months/years). Ticking a one-off moves it to Done (Reopen brings it back); ticking a repeat moves it to its next date after today, skipping missed ones, and keeps the day of the month (31 Jan → 28 Feb → 31 Mar). Every tick can be undone from the toast; a repeat's latest tick also from its detail.
  - Open is grouped Overdue / Today / Next 7 days / Later / No due date; Done by month. Filters: for whom, repeating, added by (Done: done by). Sorts: due date, recently added, title.
  - Home has a "To do" card (mine + either of us, overdue or due within 7 days, tickable). The Plans page has a live Tasks card; Home's module tiles show Tasks as ready.
  - Not included, by decision: reminders/notifications, times of day, subtasks, lists/categories, priority, attachments, private tasks.
  - Shared pieces: `WhenPicker.tsx` now also has `DuePicker` (Today / Tomorrow / Pick a date / No due date) on the same chip code; `ListToolbar`'s random-picker button is optional; toasts can carry an action button (Undo).
  - Schema: migration `20261205120000_tasks.sql` adds `tasks`, `task_completions`, `task_next_due()` and the `complete_task` / `undo_task_completion` RPCs (see ARCHITECTURE → Database). `npm run test:db` runs **119 checks**, all passing (32 new: RLS, membership and "tick as yourself" checks, double-tick protection, undo, month-end repeats, cascade, anon).
  - Tests: `npm test` runs **41 tests**, all passing: unit tests for the task helpers (next due date on 14 cases shared with the database test, groups, labels, sorting, filters, local-day handling) and demo flows (add a task, tick it off, reopen it; tick and undo a repeat; Home's To do card).
  - First-load JS, gzipped (entry chunk + preloads, gzip level 9): **159.5 kB before → 160.7 kB after** (+1.2 kB: the Tasks provider and its backend methods, which Home and Plans need for their counts). Vite's own figure for the entry chunk is 162.56 kB. The Tasks section is a 4.7 kB chunk; the Home card, task helpers and tick button are separate small chunks. The real build contains no sample tasks (checked by searching the build).
  - Export: format version 4 adds `tasks` (tasks and completions with titles).
  - New illustration: `public/art/illustrations/checklist.png`.
  - Verified in demo mode at 1280 px, 375 px and 344 px: lists and groups, detail panel and sheet, tick from the list with toast Undo, Reopen, Done tab, add a monthly task and tick it twice (31 Jan → 28 Feb → 31 Mar), the Home card and the Plans card. No horizontal overflow; no console errors after a clean reload. The production build (`preview`) opens on the sign-in page with no console errors. The export button wasn't clicked (it downloads a file).
  - Live: migration applied by the owner with `npx supabase db push --remote` (2026-12-05), and the site is deployed: the live bundle includes Tasks and the sign-in page loads with no console errors. Ticking and undoing on the hosted project (signed in) still need checking on a device.
- **Polish pass** (2026-12-04), no new features:
  - **Faster first load.** Watch, Food, Dates and Settings load when first opened (`React.lazy`; AppShell shows `Loading` around its outlet). Demo mode is now decided at build time (`__DEMO_MODE__` in `vite.config.ts`), so a real build contains no demo backend, sample movies or sample places (checked by searching the build for their strings). First-load JS, gzipped: **190.8 kB → 161.4 kB**; each section is 2–9 kB on top. The rest of the first load is about 75 kB of React + router and about 60 kB of supabase-js, which the first screen needs to know who's signed in. Reaching 100–120 kB would mean loading supabase-js lazily behind the `Backend` interface; not done (see Known gaps).
  - **Lint:** `npm run lint` (ESLint 10 flat config with `react-hooks` 7, including the React Compiler rules). It lives in `tools/lint/` with its own TypeScript 6.0, because typescript-eslint can't use TypeScript 7; run `npm run lint:install` once. Everything it found is fixed: forms that reset when their dialog opens now use `useOnOpen` (Dialog.tsx) instead of effects; drafts that follow a changed saved rating or profile are adjusted during render; the offline caches are read once when the providers mount (App keys them by household); Discover's results are tied to the query they were fetched for. The few remaining `eslint-disable` comments each give a reason.
  - **Tests:** `npm test` (Vitest + Testing Library, jsdom, `--mode demo`): unit tests for `normaliseLink`, date formatting and local-day handling, watch-date sorting and tier sorting (`compareTiers`, now shared by Watched, Food and Dates), plus flows against the demo backend: add a place, add a date idea, mark it done, rate it. 14 tests, all passing.
  - **CI:** the deploy workflow runs lint and tests before the build.
  - **Fixes:** PlaceFields uses a functional state update; the tier picker's buttons have proper accessible names ("A, Excellent" instead of "AExcellent"); the empty To try list no longer says "Search Google Maps" while Google is off; Watch trending no longer shows the other kind's list after switching Movies/Series; Collection no longer loads twice at start.
  - **Shared code and names:** `ListToolbar` (picker, sort, filters, `AddedByFilter`, `NeedsMyRatingFilter`, `ResultCount`) replaces the duplicated toolbar in Food and Dates; `AvatarPicker` moved to components. Layout classes are neutral: `.list-detail`, `.list-pane`, `.section-head*`, `.subnav-row`, `.add-btn`, `.shuffle-picker-*`.
  - Verified in demo mode at desktop and 375 px: Food list, filters, detail and picker; Dates Done list and detail sheet; Discover search, URL-driven search and Series trending; Home. Settings → Export downloads version 3 with date ideas, completions, ratings and an embedded date photo. No console errors. The production build (`preview` launch config) opens on the real sign-in page with no console errors.
- **Date ideas** (2026-12-04): Explore → Date ideas is live, with **In the jar** and **Done** tabs.
  - Add an idea with an optional category (suggestion chips or your own), cost (Free–$$$), time needed, web link, notes and a linked Food place. You can mark it as already done when adding it.
  - The detail has "We did this" / "We did it again" (date optional, repeats allowed, editable later), the link, a button to the linked food place, and, once done, both people's S–D tier, review and up to 4 photos.
  - Jar filters (category, cost, time, added by) and Done filters (category, needs my rating); sorts including either person's tier; a "Pick from the jar" picker. Home has a "Date night?" card, dates join "Waiting for your rating", and there's a Date ideas module tile and Explore card. The export (now version 3) includes date ideas and embeds their photos.
  - Shared pieces, so Food and Dates don't duplicate code: `useHouseholdData` (offline cache, live sync, online-only writes), `savePhotoRating`, `PhotoRatingCard`, `ShufflePicker`, `useDetailParam`, `Photos.tsx` and `WhenPicker.tsx`. Photo backend methods now take a bucket.
  - New jar illustration: `public/art/illustrations/jar.png`.
  - Schema: migration `20261204170000_date_ideas.sql` adds the three tables, the private `date-photos` bucket and its policies. `npm run test:db` runs 87 checks, all passing.
  - Verified in demo mode at desktop and 375 px: add (bad links refused), mark done, the detail following its tab, rate with a photo, the food-place link, the jar picker from the list and Home, Explore counts, and the Food rating card after the refactor. No console errors after a clean reload. The export button wasn't clicked (it downloads a file).
  - Live: migration applied by the owner with `npx supabase db push --remote`, and the site is deployed. Real Storage uploads (both buckets) are still untested on the hosted project.
- **Fixes** (2026-12-04): Escape inside a dialog no longer also closes the movie or place detail behind it. An open place now follows its tab: logging its first visit switches the list to Visited, and deleting its last visit switches back to To try.
- **Art is now replaceable files** (2026-12-04): every code-drawn picture is a PNG in `public/art/`: 7 illustrations, 6 avatars, 6 decorations, logo, app icon and paper texture. The app loads those files, so redrawing one means saving over it. `docs/ASSETS.md` lists every file, its size and where it appears. `npm run art` regenerates missing PNGs from the original drawings (moved to `src/art-source/`). `npm run icons` now builds the PWA icons and `favicon.png` from `public/art/app-icon.png` and `logo.png`; `favicon.svg` is gone. Verified in demo mode: all images load on Home, Watch, Settings and Food.
- **Food places** (2026-12-04): Explore → Food places is live, with **To try** and **Visited** tabs.
  - "Add a place" searches Google Maps and prefills name, cuisine, area and price, which you can edit. Places can also be added by hand, and marked as already visited when added.
  - The detail shows live Google data: up to 5 photos with credits, address, phone, website, hours, open now, and Google's star rating. It has "Open in Google Maps" and Directions links, visits (repeats allowed, date optional), and both people's S–D tier, review and up to 4 of their own photos.
  - Filters (cuisine, area, price, added by, needs my rating), sorts (including either person's tier) and a "Where should we eat?" picker. Home's "Waiting for your rating" now includes places. The JSON export includes food data and embeds review photos.
  - Schema: migration `20261204160000_food_places.sql` adds `food_places`, `food_visits`, `food_ratings`, the private `food-photos` bucket and its policies. `npm run test:db` (now with a Storage stub) runs 71 checks, all passing.
  - New edge function `supabase/functions/places` proxies Google Places (New) with a server-side key.
  - Verified in demo mode at desktop and 344 px: add via search, add as visited, rate with a photo, photo viewer, Google gallery, Home list, and fold 344 ↔ 880 keeping a review draft. No console errors. The export button wasn't clicked (it downloads a file).
  - **Decision (2026-12-04): run without Google for now.** The owner's Google Cloud project has no billing account, and Google requires one for every Maps Platform API, so Google search, details and photos are switched off (`VITE_GOOGLE_PLACES` unset). Places are added by hand; "Open in Google Maps" and Directions still work (plain links, no API). All the Google code stays in place. **Later, if hand entry turns out not to be enough:** link billing, set daily quota caps (see ARCHITECTURE → Google Places costs), set the key secret, deploy `places`, and set the repository variable `VITE_GOOGLE_PLACES=on`.
  - Live: migration applied by the owner with `npx supabase db push --remote` (without `--remote` the CLI targets a local Docker stack). Real Storage uploads are still untested.
- **Series** (2026-12-04): the Movies tab is now **Watch**, with a Movies / Series switch. There is no episode tracking, by the owner's choice: a series is either on the watchlist or finished. Each person gives it one S–D rating for the whole show.
  - Schema: migration `20261204150000_series.sql` adds `media_type` and the series columns to `movies`, and changes uniqueness to include the kind. `npm run test:db` now runs 44 checks, all passing.
  - The TMDB proxy allows `search/tv`, `tv/{id}`, `genre/tv/list` and `trending/tv/*`.
  - Verified in demo mode at desktop and 344 px: watchlist, detail, mark finished, the Finished tab, search, and the switch keeping the sub-tab.
  - Live: the migration is applied to the hosted project, the TMDB function is redeployed (signed-out callers still get 401), and the site is deployed. Real TMDB TV search on devices still needs the owner to check, since it needs a signed-in user.
  - `.claude/launch.json` has a `demo` server (port 5174, `--mode demo`).
- **Deployed:** repo https://github.com/zwh988/our-space, live at https://zwh988.github.io/our-space/ (GitHub Pages via Actions). The Pages source is GitHub Actions, and the repository *variables* `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set. Verified live: the sign-in page loads against the hosted project with no console errors. The deploy now fails, rather than publishing demo mode or a broken build, if either variable is missing or holds more than the bare value (for example `NAME = value`). Commits use the GitHub noreply address, set in this repo's local git config, so no personal email is published.
- **Usernames instead of emails:** sign-in asks for a username, which `src/lib/login.ts` maps to `<username>@<VITE_LOGIN_EMAIL_DOMAIN>` (default `our-space.invalid`, which can never receive mail). A full email still works for older accounts. Existing hosted accounts need their email changed to the username form.
- **Hosted project live** (`klbiuyxihsqfqpxtsghh`, Tokyo): all 4 migrations applied. The initial migration no longer uses pgcrypto, which isn't on the search path on hosted Supabase; the test harness no longer loads it either. Verified live: `keepalive()` returns ok; signed-out callers get 401 on tables and RPCs; sign-ups are disabled.
- **TMDB proxy hardening:** the gateway's `verify_jwt` accepts the public publishable key, so the function now also checks for a real signed-in user via `/auth/v1/user`. Deployed by the owner, with `TMDB_READ_TOKEN` set; verified that signed-out callers get 401.
- `.env.local` holds the project URL and the publishable key (gitignored).
- **Keep-alive:** migration `20261204140000_keepalive.sql` adds `public.keepalive()`, callable while signed out and reading no data. `.github/workflows/keepalive.yml` calls it daily and skips quietly until the repository variables exist. `npm run test:db` now runs 36 checks, all passing. Ran successfully on GitHub on 2026-12-04.
- **Supabase prep:** CLI pinned (`npx supabase`), `supabase/config.jsonc` (sign-ups off, `tmdb` requires a JWT), and migration `20261204130000_explicit_grants.sql` (explicit table grants; anon gets nothing). `npm run test:db` applies all migrations to an in-memory Postgres with a stub auth schema and runs 34 RLS/RPC checks: all pass. The hosted project itself has not been created yet.
- **Neutral theme:** warm greys with a charcoal accent and muted tier colours. Token names in `styles/tokens.css` are unchanged (`--grape` is now the charcoal primary). The logo and icons were regenerated to match.
- **Past viewings:** an "Already watched" button on movies not in the collection; a date chooser with Today / Yesterday / Pick a date / Don't remember; a "Log a past watch" entry on the Watched tab. Undated viewings group under "Date not recorded".
- **Migration** `20261204120000_watched_date_optional.sql` makes `watched_records.watched_on` nullable.
- The dev server (`.claude/launch.json`) listens on the LAN, so phones and tablets on the same Wi-Fi can open it.

## Done
- **Foundation:** Vite + React 19 + TypeScript PWA (`vite-plugin-pwa`, cached shell, TMDB image cache), self-hosted fonts, hash routing for any static host.
- **Database:** `supabase/migrations/20261204000000_init.sql` covers households, members, movies, watchlist, watched records (rewatches allowed), and ratings (one per person per movie). It also adds RLS, the onboarding RPCs (create/join with an invite code, max 2 members) and the realtime publication, guarded so it is skipped when Realtime is absent.
- **TMDB proxy:** `supabase/functions/tmdb` is read-only and allow-listed, and requires a signed-in user. The client calls it through the configurable `VITE_TMDB_PROXY_URL`.
- **Data layer:** a `Backend` interface with Supabase and local-demo implementations. Only the data layer imports Supabase.
- **State:**
  - session state with a cached membership for offline use;
  - collection state: offline cache, realtime and refresh-on-focus sync, and writes refused clearly when offline;
  - toasts.
- **UI:**
  - sign-in, plus a demo person picker;
  - onboarding (create or join a household);
  - adaptive shell: bottom bar, icon rail or sidebar depending on width;
  - Home: greeting, stats, picker, "waiting for your rating", recent rows, module overview;
  - Movies: Discover (trending, search, load more), Watchlist (grid or list, sort, filters by genre / who added / length, random picker), Watched (grouped by month, sort by date / title / either person's tier, tier filter, "needs my rating");
  - movie detail: add/remove, mark watched with a date, watched again, edit or delete viewings, both ratings with only your own editable;
  - placeholder pages for Plans and Household, and for Memories under Explore;
  - Settings: profile and avatar, invite code, tier legend, JSON export, TMDB attribution, sign out.
- **Assets:**
  - logo and app icons (`npm run icons`);
  - six pixel-art avatars;
  - S–D tier badges;
  - illustrations for empty states, loading and errors (popcorn, ticket, magnifier, dice, cloud, clapperboard);
  - scrapbook decor (tape, sparkles, hearts, pixel stars) and a paper grain texture.
- **Deploy:** `.github/workflows/deploy.yml` builds and deploys to GitHub Pages using repository variables.

## Verified (browser emulation, demo mode)
- No horizontal overflow on any page at 344, 375, 768, 1024 and 1180 px wide. 344 px is a narrow Fold7 cover screen.
- Fold/unfold mid-edit at 375 ↔ 880 px: the open movie, the selected tier and the typed review were all kept. The layout switched between a full-screen sheet and a side panel.
- iPad portrait (820×1180) and landscape (1180×820): rail or sidebar, with list and detail side by side.
- Flows checked: add to watchlist, save a rating (partner's rating untouched), random picker, search deep links. No console errors.

## Not yet verified
- Keep-alive: the first manual run on GitHub succeeded (2026-12-04). The daily schedule takes over from here.
- Live realtime between the two partners' own devices. Functional flows were checked by the owner on the hosted project.
- On real hardware (Fold7, iPad), PWA installation, and iOS safe-area and standalone behaviour.
- Exact Fold7 CSS viewport widths. The breakpoints assume about 344–412 px folded and about 750–880 px unfolded.

## Known gaps / ideas
- First-load JS is 161 kB gzipped (React + router about 75 kB, supabase-js about 60 kB). To go lower: load the Supabase backend with a dynamic import behind the `Backend` interface.
- `npm audit` reports moderate advisories in `glob`/`minimatch`, pulled in by dev tooling only; not in the shipped app.
- Open spec decisions (SPEC §11): manual movie-entry fallback, notifications (Tasks and Calendar reminders depend on this), final branding.
- Tasks: ticking and undoing (the `complete_task` / `undo_task_completion` RPCs) haven't been tried signed in on the hosted project yet.
- Calendar: Google/Apple integration deferred (see Latest changes → Calendar for the planned approach). No reminders for events until notifications are settled.
