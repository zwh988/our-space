# Architecture

See `SPEC.md` for product requirements. This file explains how the code meets them.

## Overview

```
Browser (React PWA, GitHub Pages)
  UI (pages/, components/)
    └─ state/ (Session, Collection, Food, Dates, Tasks, Calendar, Renovation, Expenses, Budgets, Memories, Toasts)  ← React state only, no backend imports
         └─ data/backend.ts  — Backend interface  ← the only seam to storage
              ├─ data/supabaseBackend.ts           (managed or self-hosted Supabase)
              └─ data/demoBackend.ts               (local demo, this browser only)
    lib/tmdb.ts — TMDB search/details via a proxy endpoint (or demo catalogue)
    lib/places.ts — Google Places search/details/photos via a proxy endpoint (or demo places)
    lib/push.ts — Web Push subscribe/unsubscribe on this device; public/push-sw.js — the service worker's push handlers

Supabase project
  Postgres + RLS          supabase/migrations/*.sql
  Auth (GoTrue)           username + password (stored as <username>@our-space.invalid), sign-ups disabled
  Realtime                pushes changes to the partner's devices
  Edge Function `tmdb`    supabase/functions/tmdb — read-only TMDB proxy holding the token;
                          checks for a real user session itself (the gateway also lets the publishable key through)
  Edge Function `places`  supabase/functions/places — read-only Google Places (New) proxy holding the key;
                          same user check; fixed field masks; responses marked no-store
  Edge Function `notify`  supabase/functions/notify — sends queued notifications with Web Push (VAPID);
                          called by the database (pg_net), checks a shared secret, uses the service role
  pg_cron                 runs public.run_notifications() every minute
  Storage buckets         `food-photos`, `date-photos`, `renovation-photos`, `receipt-photos`, `memory-photos` (private)
                          — <household_id>/<user_id>/<file>.jpg
```

## Backend coupling rules

- Only `src/lib/supabase.ts` and `src/data/supabaseBackend.ts` import `@supabase/supabase-js`. `lib/tmdb.ts` calls the proxy with plain `fetch`, using `backend.authHeaders()` for the signed-in user's token.
- UI and state code use domain types from `src/lib/types.ts` (camelCase) — never database rows.
- The `Backend` interface is deliberately small and storage-agnostic, so a different backend (self-hosted Supabase needs no change at all; a plain Postgres + custom API would need a new implementation) can be swapped in.
- Writes need a connection. Reads fall back to the last copy cached in `localStorage`, so saved movies stay viewable offline or when the backend/TMDB is down.

## Database

- Plain PostgreSQL tables, constraints, triggers and RLS policies.
- Supabase-specific pieces used, all of which exist in self-hosted Supabase:
  - `auth.users` (foreign keys) and `auth.uid()` (in RLS policies and RPCs);
  - `authenticated` / `anon` roles;
  - the `supabase_realtime` publication (its setup is skipped when absent).
- Migrations are named `<timestamp>_<name>.sql` (Supabase CLI format).
- Shared records carry `household_id`; personal contributions (ratings) carry `user_id` too. RLS: members read the household's rows; only authors edit their own ratings. A future "private" record type adds its own owner-only policy.
- **Food places** (`food_places`, `food_visits`, `food_ratings`) mirror the movie tables: a place is "to try" until it has a visit; visits allow repeats with an optional date; one rating per person per place. `google_place_id` is optional (places can be added by hand) and unique per household. Google's terms allow storing only the place ID, so name, cuisine, area, price and notes are the household's own editable fields; address, hours, Google rating and Google photos are fetched live through the `places` function and kept in memory only (never in the database or the offline cache).
- **Date ideas** (`date_ideas`, `date_completions`, `date_ratings`) follow the same pattern: an idea is "in the jar" until it has a completion; completions allow repeats with an optional date; one rating per person per idea. `food_place_id` optionally links an idea to one of the household's food places (a trigger checks it's the same household; deleting the place clears the link). `link` must start with `http(s)://`.
- **Tasks** (`tasks`, `task_completions`): `due_on` is optional; `for_user` is a household member or null (either of us), checked by a trigger. `repeat_unit` (`day|week|month|year`) and `repeat_every` (1–365) need a due date. A one-off is done when `done_at`/`done_by` are set (a repeating task never is, by a check constraint); `done_by` can only be yourself (trigger). Every tick is a `task_completions` row holding the due date it fulfilled. Ticking and undoing go through two `security invoker` RPCs, so RLS still applies:
  - `complete_task(task, expected_due, today)` locks the task row and does nothing (returns false) if it's already done or its due date no longer matches what the person saw, so two simultaneous ticks can't move a repeat twice. For a repeat it sets `due_on` to `task_next_due(...)`: the first repeat date after both the old due date and the client's `today` (the client's local date, not the server's UTC one). Days and weeks step from the due date; months and years step from `repeat_anchor` (the due date as a person last set it; the client sends it only when the due date is edited) so 31 Jan → 28 Feb → 31 Mar.
  - `undo_task_completion(completion)` removes the task's latest tick only, reopening a one-off or restoring a repeat's due date.
  - `src/lib/tasks.ts` has the same `nextDue` for the demo backend; both are tested against `src/lib/nextDueCases.json` (`npm test` and `npm run test:db`).
- **Calendar** (`calendar_events`): one row per event; repeats are expanded on the client (`occurrencesBetween` in `src/lib/calendar.ts`), never stored as rows. Dates are `date`s and times are wall-clock `time`s with no time zone (shown as stored). `ends_on` is null for a single day; `end_time` needs a `start_time` and may be earlier only when the end date is later (overnight). `repeat_unit` (`week|month|year`), `repeat_every` (1–99) and `repeat_until` (needs a repeat); month and year repeats step from `starts_on`, clamped to the month's end. `category` is one of `us|family|work|travel|birthday`. A trigger checks that `for_user` is a member and `date_idea_id` is in the same household; deleting the idea clears the link. Date helpers shared with Tasks (`localDayOf`, `addDaysISO`, `addMonthsISO`, `daysBetween`) are in `src/lib/days.ts`.
- **Renovation** (`renovation_rooms`, `renovation_items`, `renovation_products`, `renovation_wants`): amounts are whole cents in `bigint` columns (never floats; the client keeps them as numbers). Room names are unique per household, case-insensitive, so an import can match rooms by name. An item is bought when `paid_cents` is set (`bought_on` needs it). `chosen_product_id` must be one of the item's own options (trigger); deleting that option clears it. A trigger keeps every link inside one household and requires an option's `photo` path to be in the household's folder of the private `renovation-photos` bucket. Wants (`unique (item_id, user_id)`) may be written by either member for either member, because an import fills in both people's columns; the app only lets you edit your own. Deleting a room cascades to its items, options and wants; the client deletes the options' photos afterwards.
  - Totals, money parsing/formatting and statuses: `src/lib/renovation.ts`. The import (CSV parsing, column guessing, link resolution) is pure code in `src/lib/renovationImport.ts`, tested in `renovation.test.ts`. Airtable exports links as names, so an option is matched to an item through the Items table's own list of products first, and by the option's item name only when that's unambiguous. `importRenovation` inserts rooms, items, options and wants with ids made on the client, and deletes what it added if a step fails. Photos are fetched from the export's attachment URLs (Airtable allows cross-origin reads), shrunk like rating photos, and uploaded before the rows are added.
- **Expenses** (`expenses`, `settlements`): amounts are whole cents in `bigint` columns. An expense stores `other_share_cents`, what the person who didn't pay owes the payer; check constraints tie it to `split` (`equal` = half rounded down or up, `other` = the whole amount, `none` = 0, `custom` = 0…amount). A settlement has `paid_by` ≠ `paid_to`. A trigger checks that the people are household members and that `receipt` is in the household's folder of the private `receipt-photos` bucket. The balance is never stored: `balanceFor` in `src/lib/expenses.ts` adds the shares of expenses I paid and the settlements I paid, and subtracts the other person's. Money helpers (`formatMoney`, `parseMoney`) are in `src/lib/money.ts` (Renovation re-exports them).
- **Budgets** (`budgets`, `savings_goals`, `goal_entries`): a `budgets` row means "from this month on, this category's budget is X": `category` is an Expenses category or `'total'`, `starts_on` is the first of a month, `amount_cents` null clears the budget from then on; one row per household, category and month (upserted). Saving a month's budgets also deletes later rows for the changed categories, so a change applies from that month onward and earlier months keep theirs (`setBudgets`). Spending is never stored: `monthBudget` in `src/lib/budgets.ts` adds up that month's `expenses` (the whole amount, whoever paid). A goal entry's `amount_cents` is positive (put in) or negative (taken out), never 0; a trigger checks the goal is in the same household and `person` is a member. Saved, the monthly amount needed and the on-track pace are worked out in `goalProgress`.
- **Memories** (`memories`): a title, optional `happened_on`, note, up to 10 photo paths in the private `memory-photos` bucket (any member's folder in the household, since both of us edit every memory) and a `milestone` flag (needs a date). The optional link is four nullable foreign keys (`movie_id`, `food_place_id`, `date_idea_id`, `event_id`, at most one set, `on delete set null`); the client sees it as `link: { kind, id }`. A trigger checks the link and photos belong to the household. Sorting, grouping, "on this day" and anniversaries are in `src/lib/memories.ts` (`anniversaryYears` mirrors `public.same_day_of_year`). Memories data is loaded only under Explore (`MemoriesScope` wraps `/explore` and `/explore/memories`) and by Home's lazy On this day card, which mounts its own provider.
- **Notifications** (`push_subscriptions`, `notification_prefs`, `notification_outbox`, `calendar_events.reminder_minutes`): see "Notifications" below.
- **Rating photos** live in private buckets: `food-photos` for food ratings and `date-photos` for date ratings, with the same rules. The description below uses food; dates are identical.
- **Review photos** live in the private `food-photos` bucket. `food_ratings.photos` holds up to 4 relative paths; a trigger requires each path to be in `<household_id>/<author's user_id>/`. Storage policies: members of the household (first folder) can read; you can upload only into your own folder; any member can delete household photos (deleting a shared place removes both people's reviews). The client shrinks photos to at most 1600 px JPEG before upload (EXIF, including GPS, is dropped) and shows them through short-lived signed URLs. The migration's Storage section is skipped when there's no `storage` schema.
- **Movies and series share one set of tables.** `movies` holds any watchable title; `media_type` (`movie` | `tv`) says which, and the series-only columns (`season_count`, `episode_count`, `last_air_year`, `show_status`) are null for movies. Uniqueness is `(household_id, media_type, tmdb_id)` because TMDB movie and TV ids are separate number spaces. `watchlist_entries`, `watched_records` (for a series: when you finished it) and `movie_ratings` apply to both unchanged. The table keeps the name `movies` to avoid churning every query; the client calls the kind `MediaKind` (`src/lib/media.ts` holds the wording that differs).
- Onboarding goes through two `security definer` RPCs: `create_household` and `join_household` (invite code, max 2 members).
- Poster/backdrop images are stored as **TMDB relative paths**, not full URLs, so the image host can change without a data migration. The same rule applies to future uploads: store storage-relative object paths, never absolute URLs containing a hostname.

### Migrations

- Location: `supabase/migrations/`, applied in filename order, never edited after being applied anywhere — add a new file instead.
- Apply with the Supabase CLI (`npx supabase db push --remote` for the linked hosted project) or by running the files in the SQL editor in order.
- The same files must recreate the schema on a fresh self-hosted instance.

## Build, lint and tests

- **Code splitting:** `App.tsx` loads Watch, Food, Dates, Tasks, Calendar and Settings with `React.lazy`; Home, the shell and sign-in are in the first bundle. Home's "To do", "Coming up" and "On this day" cards are lazy too. The module providers (Collection, Food, Dates, Tasks, Calendar) are in the first bundle because Home and the section pages show their counts; keep them small and keep labels and helpers in the lazy chunks. The Renovation, Expenses and Budgets providers are not: a lazy layout route (`pages/HouseholdScope.tsx`) wraps `/household`, `/household/renovation`, `/household/expenses` and `/household/budgets`, so their state, pages, forms and the importer (its own chunk) load only there; the Household page's cards are lazy components inside that scope. Home's balance card (`BalanceHomeCard` in `pages/Expenses.tsx`) is lazy and mounts its own `ExpensesProvider`. Prefer this pattern for new modules whose counts appear only on their own section page. Only the module's backend methods add to the first load (they're part of the backend object).
- **Demo mode is a build-time constant** (`__DEMO_MODE__`, set in `vite.config.ts` from the Supabase variables; `DEMO_MODE` in `lib/config.ts` re-exports it). Demo-only code is reached only through `if (DEMO_MODE …)` branches, and the sample data modules are built inside `/* @__PURE__ */` calls, so a real build drops them. Keep both patterns when adding demo code.
- **Lint:** `tools/lint/` is a separate npm package (ESLint, typescript-eslint, `eslint-plugin-react-hooks`, TypeScript 6.0 for parsing only), because typescript-eslint doesn't support TypeScript 7, which the app builds with. `npm run lint:install` once, then `npm run lint`. Disable comments must give a reason (`-- why`); unused ones are errors.
- **Tests:** `npm test` runs Vitest in jsdom with `--mode demo`, so component tests use the demo backend. Unit tests sit next to the code (`src/lib/*.test.ts`); flows and setup are in `src/test/`.
- **CI:** `deploy.yml` runs lint, tests, then the build.

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` | `.env.local` / CI variable | Backend API URL (managed or self-hosted) |
| `VITE_SUPABASE_ANON_KEY` | `.env.local` / CI variable | Public anon key (safe in the browser; RLS protects data) |
| `VITE_LOGIN_EMAIL_DOMAIN` | `.env.local` / CI variable | Usernames sign in as `<username>@<domain>`; default `our-space.invalid` (a domain that can never receive mail) |
| `VITE_TMDB_PROXY_URL` | optional | TMDB proxy endpoint; defaults to `<VITE_SUPABASE_URL>/functions/v1/tmdb` |
| `VITE_TMDB_READ_TOKEN` | `.env.local` only, dev | Optional direct TMDB access while developing; leave empty in production |
| `BASE_PATH` | CI | Site base path, e.g. `/our-space/` on GitHub Pages |
| `TMDB_READ_TOKEN` | Supabase function secret | TMDB token used by the proxy |
| `VITE_GOOGLE_PLACES` | `.env.local` / CI variable | `on` turns on Google search, live details and photos for Food places. Unset = off (current decision, since Google needs a billing account) |
| `VITE_PLACES_PROXY_URL` | optional | Google Places proxy endpoint; defaults to `<VITE_SUPABASE_URL>/functions/v1/places` |
| `GOOGLE_MAPS_API_KEY` | Supabase function secret | Google key used by the `places` proxy; restrict it to "Places API (New)" |
| `VITE_VAPID_PUBLIC_KEY` | `.env.local` / CI variable | Web Push public key. Empty = Settings says notifications aren't set up |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Supabase function secrets | Web Push keys for `notify` (`npm run vapid` makes a pair); the subject is a `mailto:` contact for push services |
| `NOTIFY_SECRET` | Supabase function secret + `private.settings` | Shared secret the database sends to `notify` |

No hosts, keys or project ids are hard-coded. With both Supabase variables empty, the app runs in demo mode.

## Art

All artwork is PNG files in `public/art/`, loaded through `artUrl()` (`src/lib/art.ts`, which adds the site base path). Components never draw art inline, so files can be replaced without code changes; `docs/ASSETS.md` is the file list. The original vector drawings live in `src/art-source/` and are only used by `npm run art` (`scripts/export-art.mjs`, rendered with Vite's SSR loader and sharp), which writes missing files and leaves existing ones alone. `public/art/app-icon.png` is excluded from the offline cache; `npm run icons` derives `public/icons/*` and `public/favicon.png` from it and `logo.png`.

## Layout system (primary devices: Fold7 and iPad)

- Breakpoints by available width (CSS media/container queries), never by device detection:
  - **compact** < 600 px — Fold7 folded, phones: bottom tab bar, single column, detail as a full-screen sheet.
  - **medium** 600–1023 px — Fold7 unfolded, iPad portrait, iPad split view: navigation rail, 2-column grids, list + detail side by side where it fits.
  - **expanded** ≥ 1024 px — iPad landscape, desktop, future wall display: labelled side navigation, list + persistent detail panel, wider grids.
  - Exact Fold7 CSS widths to be confirmed on hardware.
- **State survives fold/rotate:** switching layouts changes CSS only; the React component tree stays the same, so nothing remounts. Navigation state (current section, open movie, search text, filters) lives in the URL, so it also survives reloads.
- Touch: ≥ 44 px targets, hover effects only under `@media (hover: hover)`, safe-area insets, `dvh` units for full-height layouts.
- Routing uses a hash router so the app works on any static host (GitHub Pages included) without server rewrites.

## Notifications

**How it flows.** Settings → Notifications subscribes the device (`lib/push.ts`, the VAPID public key) and saves the subscription with `save_push_subscription` (a device's endpoint belongs to whoever turned it on last). Preferences (kinds, morning time, quiet hours, time zone from the device) are one row per person. Everything to send goes into `notification_outbox`, which signed-in users can't read:
- `queue_task_reminders` / `queue_event_reminders` / `queue_anniversaries` add due items; each has a `dedupe_key` so it's queued once. They only look at a short window (2 hours after the morning time; 15 minutes after a reminder's time), so nothing stale is sent after downtime. `event_starts_on` mirrors `occurrencesBetween` in `lib/calendar.ts`.
- Triggers on ratings, watchlist, expenses and settlements queue partner activity for the other person if they turned it on, `send_after` the end of their quiet hours.
- `run_notifications()` (pg_cron, every minute) runs the queue functions and, if anything is due, calls `kick_notify()`, which POSTs to the `notify` function with pg_net. "Send a test" kicks it at once.
- `notify` claims a batch (`claim_notifications`, `for update skip locked`, retried up to 5 times after 2 minutes), sends to each of the person's devices with `npm:web-push`, removes subscriptions the push service says are gone (404/410) and marks rows sent. Rows are deleted after 30 days.
- `public/push-sw.js` (loaded into the generated service worker by `workbox.importScripts`) shows the notification and opens its hash route when tapped. The dev server has no service worker, so push only works in a build.

**One-time setup** (hosted or self-hosted Supabase):
1. `npm run vapid` → prints `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `NOTIFY_SECRET`. Keep them out of the repo.
2. `npx supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:<your email> NOTIFY_SECRET=…`, then `npx supabase functions deploy notify` (JWT verification is off for it in `config.jsonc`).
3. `npx supabase db push --remote` (the migration enables pg_cron and pg_net and schedules the job).
4. In the SQL editor: `insert into private.settings values ('notify_url', 'https://<project-ref>.supabase.co/functions/v1/notify'), ('notify_secret', '<NOTIFY_SECRET>');`
5. Set the repository variable `VITE_VAPID_PUBLIC_KEY` to the public key and redeploy the site.
6. On each device: open the installed app → Settings → Notifications → Turn on → Send a test.

Self-hosting: the same steps; set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` for the function if the platform doesn't, and point `notify_url` at the new host.

## Keep-alive (managed Supabase free plan)

Free projects pause after about a week of inactivity. `.github/workflows/keepalive.yml` calls `public.keepalive()` once a day via `POST /rest/v1/rpc/keepalive`, using the public publishable/anon key. The function returns `'ok'` and reads no data. It is the only thing signed-out callers may execute. Caveats: Supabase does not guarantee what counts as activity, and GitHub disables scheduled workflows in public repos after 60 days without commits. Neither applies once self-hosted.

## Export and backup

- **Database:** `pg_dump` against the project's connection string (Supabase dashboard → Connect), e.g.
  `pg_dump --no-owner --no-privileges --schema=public "$DATABASE_URL" > backup.sql`.
  `supabase db dump --data-only` also works. Auth users are in the `auth` schema; dump it separately if accounts should move too (password hashes move with it).
- **Uploaded files:** photos in the `food-photos`, `date-photos`, `renovation-photos`, `receipt-photos` and `memory-photos` buckets, referenced by relative paths. Copy the bucket with the Storage API or S3-compatible tools (Storage → S3 settings in the dashboard).
- **In-app:** Settings → "Export our data" downloads one JSON file (format version 9; 9 adds memories, event reminders and `photosIncluded`) with movies, series, food places and visits, date ideas and completions, tasks and their completions, calendar events (with the linked date idea's title), the renovation (rooms, items, options and wants, amounts in cents, option photos embedded; loaded at export time since its provider isn't mounted elsewhere), expenses and settle-ups (cents, receipt photos embedded; loaded the same way), budgets, savings goals and their entries (cents; loaded the same way), memories (loaded the same way), both people's ratings and reviews, and every photo embedded as a data URL, unless "Include photos" is unticked (then only the photo paths are in the file).

## Google Places costs

Currently **off** (`VITE_GOOGLE_PLACES` unset): no Google calls are made, so there is nothing to pay. To turn it on: link billing to the Google Cloud project, enable Places API (New), set daily caps under APIs & Services → Places API (New) → Quotas (suggested: Autocomplete 300, GetPlace 30, GetPhotoMedia 30 per day), `npx supabase secrets set GOOGLE_MAPS_API_KEY=...`, `npx supabase functions deploy places`, then set the repository variable `VITE_GOOGLE_PLACES=on` and redeploy.

Billed per request by Google (a billing account is required). With fixed field masks: autocomplete requests followed by a details call share a session; opening a place's detail is one details call (it includes contact info, hours and rating, which Google prices in a higher tier) plus up to 5 photo requests. Results are kept in memory for the visit, so reopening a place doesn't call Google again until the app reloads. For two people this should stay inside Google's free monthly usage, but set a daily quota cap on the Places API and a budget alert in Google Cloud.

## Future migration to self-hosted Supabase (not in scope now)

1. Stand up self-hosted Supabase (Docker) on the home server, with HTTPS on a stable hostname — the app is served over HTTPS, so an HTTP backend would be blocked as mixed content.
2. Apply `supabase/migrations/*` in order to the new database.
3. Copy data: `pg_dump` the `public` schema (and `auth` for existing accounts) from managed, restore into self-hosted. Keep the JWT secret consistent, or have both people sign in again.
4. Deploy the `tmdb`, `places` and `notify` edge functions and set their secrets on the new instance (see Notifications for `notify` and `private.settings`).
5. Copy the `food-photos`, `date-photos`, `renovation-photos`, `receipt-photos` and `memory-photos` Storage buckets.
6. Change `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in CI and redeploy the frontend. No code changes expected.
   Disable or delete `.github/workflows/keepalive.yml`, which is no longer needed (the `keepalive()` function is harmless to keep).
7. Consider: remote access (reverse proxy / tunnel), TLS renewal, backups of the home server, uptime (the PWA's offline read cache softens short outages), email delivery for auth if magic links/password resets are added.

Not planned: running managed and self-hosted side by side or synchronising between them.
