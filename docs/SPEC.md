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
- v1.5 (2026-12-05) — Tasks module under Plans (shared to-dos and household reminders, optional due date, for either of us or one person, repeats).
- v1.6 (2026-12-05) — Calendar module under Plans (shared events with categories, repeats and multi-day spans; tasks' due dates and planned date ideas shown on it). Google/Apple calendar integration deferred to a later improvement.
- v1.7 (2026-12-07) — Renovation module under Household (rooms with budgets, items, shortlisted options with prices, links and photos, each person's must-haves and nice-to-haves, budget vs. expected vs. spent), with a one-time import from Airtable CSVs.
- v1.8 (2026-12-07) — Expenses module under Household (who paid, equal / custom / for-the-other / not-shared splits, a running balance with Settle up, fixed categories, a monthly by-category view, one receipt photo). No import and no link to Renovation.
- v1.9 (2026-12-07) — Budgets module under Household: a monthly budget per Expenses category plus an optional overall total, counting the whole household's spending; and savings goals (wedding, renovation, mortgage deposit…) with money put in and taken out, a monthly amount needed and on-track pace. Replaces the Budgets placeholder.

- v1.10 (2026-12-15) — Navigation: Explore and Plans merged into **Together** (Calendar, Food places, Date ideas, Memories); Tasks moved to Household; four tabs. Watch: one search box above every view searching movies and series together, with an Add button on each result; Discover became Trending; a search box on Home. Approved by the owner.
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

- **Discovery:** one search box at the top of every Watch view (and on Home) searches TMDB movies and series together; results are grouped Movies / Series, each with an **Add** button (or “On watchlist” / “Watched”), and tapping a result opens its detail. A **Trending** tab shows this week's trending titles. Detail shows poster, title, year, genres, synopsis and other metadata.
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
- **Search and Trending:** series come up in the same Watch search as movies; Trending has its own series list; detail shows years aired (e.g. 2019–2023 or 2021–present), number of seasons and episodes, and whether the show has ended, been cancelled or is still running.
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
- **In the jar / Done:** an idea stays in the jar until you mark it done. Like visits, repeats are allowed and the date is optional. You can mark an idea as already done when adding it. To schedule one for a specific day, "Plan it" adds a Calendar event linked to the idea; once that day has passed, the idea offers "We did it" for the planned date.
- **Ratings:** once done, one S–D tier, optional review and up to 4 of your own photos per person.
- **Lists:** jar filters by category, cost, time and who added it; Done filters by category and "needs my rating"; sorts by added date, title, cost, time, last done or either person's tier. A "Pick from the jar" picker, also on Home as "Date night?".
- No starter ideas are preloaded.

### Tasks (added 2026-12-05)

Under Household (moved from Plans on 2026-12-15).

- **A task** has a title, optional notes, an optional due date (Today / Tomorrow / Pick a date / No due date; no time of day), and who it's for: either of us (the default), me, or my partner. Both of you can add, edit, tick off and delete any task.
- **Repeats** (optional, need a due date): every N days, weeks, months or years. A repeating task never goes to Done: ticking it records who did it and moves the due date to the next date after today, skipping missed dates. Monthly and yearly repeats keep the day you set (31 Jan → 28 Feb → 31 Mar).
- **Open / Done:** a one-off task moves to Done when ticked; Reopen moves it back. A tick can be undone straight away from the toast, and a repeating task's latest tick can be undone from its detail (the due date goes back).
- **Lists:** Open is grouped into Overdue, Today, Next 7 days, Later and No due date; Done is grouped by the month it was done. Filters: who it's for (anyone, mine incl. either of us, partner's, either of us only), repeating or one-off, added by; on Done, done by. Sorts: due date, recently added, title (Done: recently done, title).
- **Home:** a "To do" card with my and either-of-us tasks that are overdue or due in the next 7 days, tickable from there.
- **Not included (decided 2026-12-05):** reminders (added 2026-12-14: the morning message under Notifications), times of day, subtasks/checklists, lists or categories, priority, attachments, private tasks, calendar sync.

### Calendar (added 2026-12-05)

Under Together (moved from Plans on 2026-12-15).

- **An event** has a title, a date (or a start and end date, "over several days"), all day or a start time with an optional end time, a category, who it's for (both of us, the default, me, or my partner), an optional place and notes. Times are wall-clock times with no time zone. Both of you can add, edit and delete any event.
- **Categories** (fixed, each with a colour): Us, Family & friends, Work, Travel, Birthdays.
- **Repeats** (optional): every N weeks, months or years, with an optional end date. Monthly and yearly repeats keep the start day (clamped to the month's end). An edit applies to every occurrence; there are no one-off exceptions.
- **Views:** Month (a grid starting on Monday, with the chosen day's agenda beside it when there's room, below it otherwise) and Upcoming (the next 60 days, by day). Filters: who it's for, category, and a toggle to show tasks' due dates (on by default; open tasks can be ticked from the calendar).
- **Date ideas:** "Plan it" from an idea creates an event linked to it. Once a planned day has passed, the idea asks "Did you do it?" and "We did it" marks it done on that date.
- **Home:** a "Coming up" card with the next 7 days' events.
- **Not included (decided 2026-12-05):** reminders (added 2026-12-14: per event, under Notifications), time zones, per-occurrence edits, invitations, private events. **Google/Apple calendar integration is a later improvement:** first a read-only subscription (ICS) feed that Google and Apple calendars can subscribe to; possibly importing an external calendar from a pasted secret ICS link after that; no OAuth or two-way sync.

### Renovation (added 2026-12-07)

- **Rooms** each have a name and an optional budget. **Items** belong to a room (e.g. Kitchen → Fridge), with an optional budget and notes; item names may repeat across rooms (a ceiling fan in several rooms).
- **Options** are the products shortlisted for an item: name, price, web link, dimensions, notes and one photo. Each shows how its price compares with the item's budget ("$699 over budget").
- **Choosing and buying:** one option can be marked *chosen*; an item is *bought* once the amount actually paid is recorded (prefilled with the chosen option's price; date optional). Statuses: To decide, Chosen, Bought.
- **What each of you wants:** per item, each person's must-haves and nice-to-haves. You edit only your own.
- **Totals** per room and for the whole home: budget, expected (what was paid, else the chosen option's price, else the item's budget) and spent. Over-budget amounts are shown in red; items with no amount at all are counted separately. Amounts are shown with a plain "$" and stored in whole cents.
- **List:** rooms in order, each with its items; filters by room, status and "over budget only".
- **Import from Airtable:** pick the Rooms, Items and Products CSVs ("Download CSV" in Airtable). The app guesses which file is which and which column is which (both can be changed), maps "[Name]" columns to the two of you, previews what will be added with warnings, then adds everything and copies each option's photo. Importing only adds; rooms with the same name are reused. Formula and lookup columns are ignored (the app calculates them).
- **Not included (decided 2026-12-07):** who paid / splitting (that's Expenses, kept separate from Renovation), payment schedules or deposits, a currency setting, live sync with Airtable, reordering rooms.

### Expenses (added 2026-12-07)

- An **expense** has a description, amount, date, who paid (either of you), a category, optional notes and one optional receipt photo.
- **Split:** *Split equally* (an odd cent goes to the payer), *Custom* (the other person's share as an amount or a percentage), *For [the other person]* (they owe all of it) or *Not shared* (nothing owed). Only what the non-payer owes is stored.
- **Balance:** one running figure, "Sam owes you $42.50" / "You owe Sam …" / "You're all square". **Settle up** records a payment either way (prefilled with the balance, optional note); settle-ups appear in the history and can be deleted.
- **Categories (fixed):** Groceries, Eating out, Home & bills, Transport, Travel, Fun, Gifts, Health, Other.
- **History:** grouped by month with each month's total; each row shows its effect on you ("you lent $20", "you owe $26"). Filters: category, who paid, shared or not.
- **By category:** a month at a time, *Everything* or *Just my part*, a bar per category.
- **Home** shows a balance card once there are expenses. Amounts use a plain "$" and are stored in whole cents.
- **Not included (decided 2026-12-07):** importing past spending (none tracked so far), a link to Renovation (kept separate for now; no Renovation category), repeating expenses, several currencies, bank import, reading receipts (OCR), private expenses. (Budgets are their own module, below.)

### Budgets (added 2026-12-07)

Two tabs: **Monthly** and **Goals**. The design was agreed with the owner before building; savings goals were added at their request.

- **Monthly budgets:** each Expenses category can have a monthly budget (or none), plus an optional **overall** budget; without one, the overall figure is the category budgets added up.
- **What counts:** the whole household's spending in that category and month (every expense, whoever paid and however it was split). Settle-ups don't count.
- **Month to month:** a budget is set once and repeats every month until it's changed. A change applies from the month being viewed onward; earlier months keep the budget they had. Unspent money doesn't carry over.
- **Monthly view:** a month at a time (‹ ›). An overall bar (spent of budget, "$X left" / "$X over", red when over), then a bar per budgeted category; in the current month a mark on each bar shows how far through the month it is. Categories with spending but no budget are listed under "No budget". Tapping a category opens Expenses filtered to it. **Edit budgets** sets every category in one form.
- **Savings goals:** a name, a target amount, an optional target date, an optional amount already saved, a colour and a note. Money is **put in** or **taken out** (e.g. a deposit paid) with who, a date and an optional note; saved = already saved + put in − taken out. Each goal shows a bar with "$X of $Y · Z%"; with a target date, "$N a month to get there by June 2028" and **On track** / **Behind**, comparing the average put in per month since the goal was set up. Reached goals move to **Reached**; a goal can be archived (and restored) or deleted. Entries are entered by hand.
- **Household** has a live Budgets card ("$X of $Y this month · N over · Wedding 35%"); Home has a Budgets tile and no card.
- **Not included (decided 2026-12-07):** carrying unspent money over, per-person budgets, yearly or weekly budgets, alerts or notifications, custom categories, interest or returns on savings, automatic monthly contributions, splitting a goal by person, bank links, tracking a loan itself (mortgage balance, interest, repayments), and any link to Renovation (kept separate).

### Notifications (added 2026-12-14)

Web Push to the devices where each person turns them on (Settings → Notifications). Works on Android Chrome (Fold7) and, on iPad/iPhone, only from the app added to the Home Screen (iOS 16.4+). Proposed to the owner and approved.

- **Tasks:** one morning message (default 08:30, each person picks the time) listing tasks due today and overdue that are for them or for either of us. Nothing is sent on a day with none.
- **Calendar:** a reminder per event, set on the event: none, when it starts, 15 minutes, 1 hour (the default, also for existing events) or 1 day before. All-day events remind at the morning time, on the day or the day before. Repeating events remind for every occurrence. Events for one person remind only that person.
- **Partner activity (off by default):** the other person rated a movie, series, food place or date, added to the watchlist, added an expense or settled up. Three or more waiting are sent as one summary.
- **Milestone anniversaries:** "3 years ago today" for milestone memories, at the morning time (on by default).
- **Quiet hours** (default 22:00–08:00, can be turned off) hold partner activity until they end. Reminders and the morning message ignore them, since their time was chosen.
- Times are in the device's time zone, saved with the preferences. Tapping a notification opens the matching page.
- **Not included (decided 2026-12-14):** email or SMS, per-task reminder times, snoozing, notification history in the app.

### Memories (added 2026-12-14)

Under Together (was Explore until 2026-12-15). Proposed to the owner and approved.

- **A memory:** a title, a date (or "don't remember"), an optional note, up to 10 photos and who added it. Either of us can edit or delete any memory.
- **Goes with (optional):** one thing already in the app: a movie or series, a food place, a date idea or a calendar event, shown as a link. Deleting that thing keeps the memory.
- **Milestones:** any dated memory can be starred as a milestone (first date, moving in…). Each year on its date it shows on Home and, with notifications on, sends "N years ago today". 29 February milestones are remembered on 28 February in other years.
- **Views:** Timeline (by year, newest first, undated last), Photos (every photo, tap to open its memory) and Milestones (oldest first, "3 years ago").
- **Home:** an "On this day" card (only when something happened on this date in an earlier year) and a Memories tile. Explore has a live Memories card.
- **Photos** are private, shrunk to at most 1600 px with location data removed, like review photos. The export can include or leave out photos.
- **Not included (decided 2026-12-14):** albums, captions per photo, videos, comments or reactions, automatic memories from other modules, sharing outside the household.

### Future modules: placeholders only

Visible in navigation / module overview with a consistent "planned" treatment and a short description; no half-built database tables.

| Module | Intended functionality |
|---|---|
| Smart home (added 2026-12-14) | Under Household. A floor-plan layout of the new home once moved in, with smart-home devices placed in their rooms and their status at a glance. Integration (e.g. Home Assistant) to be decided when it is built. |

## 3. Users, accounts and permissions

- Exactly two initial users, each with an individual account, sharing one household space.
- Both can add and edit shared movie records; each edits only their own rating and review.
- Authentication is required for all private data.
- The data model separates shared records from user-specific contributions, and must not assume everything will always be visible to both (future private notes, gift planning).

## 4. Navigation

Conventional app navigation (no virtual-house navigation):

1. **Home** — overview, recent movies, shortcuts, upcoming features.
2. **Watch** — a search box (movies and series together), then a Movies / Series switch and Watchlist · Watched (Finished for series) · Trending.
3. **Together** — grouped as Coming up (Calendar), Ideas (Food places, Date ideas) and Memories (all live). Replaces Explore and Plans (merged 2026-12-15).
4. **Household** — Tasks, Expenses, Budgets and Renovation (live); Smart home planned.

Old `#/explore/…` and `#/plans/…` addresses redirect to their new place (`#/together/…`, Tasks to `#/household/tasks/…`), so saved links and queued notification links keep working.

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

Date ideas: Date ideas · Date completions (one per time, date optional) · Date ratings (one per user per idea, with up to 4 photo paths).

Tasks: Tasks (title, notes, optional due date, who it's for or null for either of us, optional repeat, done time and person for one-offs) · Task completions (one per tick, with the due date it fulfilled).

Calendar: Calendar events (one row per event, repeats expanded when shown; dates and wall-clock times, category, who it's for, optional repeat and end date, optional link to a date idea).

Renovation: Rooms (name, budget, order) · Items (room, name, budget, notes, chosen option, amount paid and date once bought) · Options (item, name, price, link, dimensions, notes, photo path) · Wants (one per person per item: must-haves, nice-to-haves) · option photos in a private storage bucket.

Expenses: Expenses (description, amount, date, who paid, category, split, the other person's share, notes, receipt path) · Settlements (amount, who paid whom, date, note) · receipt photos in a private storage bucket.

Budgets: Budgets (category or overall, the month it starts from, amount or none) · Savings goals (name, target, target date, already saved, colour, note, archived) · Goal entries (goal, amount put in or taken out, who, date, note).

## 9. Milestones

1. **Foundation** — project, Supabase, auth, household membership and access rules, responsive navigation and visual foundations.
2. **Movies** — TMDB search, details, watchlist, watched history, ratings and reviews, filters and sorting, random picker.
3. **Polish** — empty/loading/error states, responsive refinement, two-account sync testing, device testing (Fold7, iPad, desktop), PWA install.
4. **Series** — done (2026-12-04).
4b. **Food places** — built (2026-12-04). Date ideas — built (2026-12-04). Tasks — built (2026-12-05). Calendar — built (2026-12-05). Renovation — built (2026-12-07). Expenses — built (2026-12-07). Budgets and savings goals — built (2026-12-07). Notifications and Memories — built (2026-12-14).
5. **Expansion** — further modules, wall-display mode, customisation, notifications/integrations.

## 10. Out of scope for release 1

Series tracking, restaurant database, smart-home floor plan and device integration, calendar integration (Google/Apple: still deferred; a subscription feed is the planned first step), tablet kiosk configuration, achievements/progression, social features — and (per §14) self-hosting and any managed↔self-hosted synchronisation.

## 11. Open decisions

Final name and branding · exact palette and typography (currently a neutral warm-grey palette; colourful accents may return later) · detailed filters/sorting · multiple watched dates (supported, date optional) · review media (movies: text only; food places: text + up to 4 photos) · notifications (settled 2026-12-14: Web Push, see §2 Notifications) · TMDB attribution placement · manual movie-entry fallback (schema leaves room for it).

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
