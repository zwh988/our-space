// Applies the repo's migrations to an in-memory Postgres with a stub of Supabase's auth schema,
// then exercises RLS and the onboarding RPCs as three different users.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const migDir = process.argv[2] ?? "supabase/migrations"
// No extensions loaded, matching hosted Supabase where pgcrypto isn't on the search path.
const db = new PGlite()

await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key);
  create role authenticated nologin;
  create role anon nologin;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to authenticated, anon;
  grant execute on function auth.uid() to authenticated, anon;
  create publication supabase_realtime;

  -- Minimal stand-in for Supabase Storage: buckets, objects with RLS on.
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, owner_id text default current_setting('request.jwt.claim.sub', true));
  alter table storage.objects enable row level security;
  grant usage on schema storage to authenticated, anon;
  grant select, insert, update, delete on storage.objects to authenticated;
`)

for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()) {
  await db.exec(readFileSync(join(migDir, f), 'utf8'))
  console.log('applied', f)
}

// Supabase grants table privileges to these roles by default; RLS then restricts rows.
await db.exec(`
  grant usage on schema public to authenticated, anon;
  -- (table grants now come from the migrations themselves)
`)

const A = '00000000-0000-0000-0000-00000000000a'
const B = '00000000-0000-0000-0000-00000000000b'
const C = '00000000-0000-0000-0000-00000000000c'
await db.exec(`insert into auth.users values ('${A}'),('${B}'),('${C}')`)

let pass = 0
let fail = 0
const ok = (name, cond, extra = '') => {
  if (cond) pass++
  else fail++
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`)
}

async function as(uid, sql, params = []) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid}', false); set role authenticated;`)
  try {
    return { rows: (await db.query(sql, params)).rows, error: null }
  } catch (e) {
    return { rows: [], error: e.message }
  } finally {
    await db.exec('reset role')
  }
}

// --- onboarding
let r = await as(A, `select create_household('Home', 'Alex', 'cat') as id`)
ok('A creates household', !r.error, r.error)
const hid = r.rows[0]?.id
r = await as(A, `select create_household('Again', 'Alex', 'cat')`)
ok('A cannot create a second household', !!r.error, r.error)
r = await as(A, `select invite_code from households`)
const code = r.rows[0]?.invite_code
ok('A reads own household + invite code', r.rows.length === 1 && /^[0-9A-F]{8}$/.test(code), code)
r = await as(B, `select * from households`)
ok('B (not yet a member) sees no households', r.rows.length === 0)
r = await as(B, `select join_household($1, 'Sam', 'frog')`, [code.toLowerCase()])
ok('B joins with invite code (case-insensitive)', !r.error, r.error)
r = await as(C, `select join_household($1, 'Eve', 'fox')`, [code])
ok('C cannot join a full household', /full/.test(r.error ?? ''), r.error)
r = await as(C, `select join_household('WRONG123', 'Eve', 'fox')`)
ok('Bad invite code rejected', /not recognised/.test(r.error ?? ''), r.error)
r = await as(C, `select create_household('Elsewhere', 'Eve', 'fox') as id`)
const hidC = r.rows[0]?.id
ok('C creates own separate household', !r.error, r.error)

r = await as(A, `select display_name from household_members order by joined_at`)
ok('A sees both members', r.rows.length === 2, JSON.stringify(r.rows))
r = await as(A, `update household_members set display_name = 'Hacked' where user_id = '${B}' returning *`)
ok("A cannot rename B's profile", r.rows.length === 0, r.error ?? '')
r = await as(B, `update household_members set avatar = 'bear' where user_id = '${B}' returning *`)
ok('B edits own profile', r.rows.length === 1, r.error ?? '')

// --- movies & watchlist
r = await as(A, `insert into movies (household_id, tmdb_id, title, genres) values ($1, 129, 'Spirited Away', '{Animation}') returning id`, [hid])
ok('A adds a movie', !r.error, r.error)
const mid = r.rows[0]?.id
r = await as(B, `insert into movies (household_id, tmdb_id, title) values ($1, 129, 'Spirited Away')`, [hid])
ok('Same TMDB movie cannot be added twice to a household', /duplicate|unique/.test(r.error ?? ''), r.error)
r = await as(C, `insert into movies (household_id, tmdb_id, title) values ($1, 999, 'Intruder')`, [hid])
ok("C cannot add movies to A's household", !!r.error, r.error)
r = await as(C, `insert into movies (household_id, tmdb_id, title) values ($1, 129, 'Spirited Away') returning id`, [hidC])
ok('C can add the same TMDB movie to their own household', !r.error, r.error)
const midC = r.rows[0]?.id

// --- series share the movies table
r = await as(A, `select media_type from movies where id = $1`, [mid])
ok('Existing rows default to media_type movie', r.rows[0]?.media_type === 'movie', r.error)
r = await as(B, `insert into movies (household_id, media_type, tmdb_id, title, season_count, show_status) values ($1, 'tv', 129, 'Some Show', 3, 'Ended') returning id`, [hid])
ok('A series can share a TMDB id with a movie', !r.error, r.error)
const sid = r.rows[0]?.id
r = await as(A, `insert into movies (household_id, media_type, tmdb_id, title) values ($1, 'tv', 129, 'Some Show')`, [hid])
ok('Same series cannot be added twice to a household', /duplicate|unique/.test(r.error ?? ''), r.error)
r = await as(A, `insert into movies (household_id, media_type, tmdb_id, title) values ($1, 'book', 5, 'Nope')`, [hid])
ok('Unknown media_type is rejected', !!r.error, r.error)
r = await as(A, `insert into movie_ratings (household_id, movie_id, user_id, tier) values ($1, $2, $3, 'A')`, [hid, sid, A])
ok('A rates a series', !r.error, r.error)
r = await as(B, `insert into watched_records (household_id, movie_id, watched_on, added_by) values ($1, $2, null, $3)`, [hid, sid, B])
ok('B marks a series finished (no date)', !r.error, r.error)
r = await as(C, `select id from movies where id = $1`, [sid])
ok("C cannot see A's series", r.rows.length === 0, r.error)
r = await as(A, `delete from movies where id = $1 returning id`, [sid])
ok('A removes the series (cascades its rating and record)', r.rows.length === 1, r.error)

r = await as(A, `insert into watchlist_entries (household_id, movie_id, added_by) values ($1, $2, $3)`, [hid, mid, A])
ok('A adds to watchlist', !r.error, r.error)
r = await as(B, `insert into watchlist_entries (household_id, movie_id, added_by) values ($1, $2, $3)`, [hid, mid, A])
ok('B cannot add an entry pretending to be A', !!r.error, r.error)
r = await as(B, `select count(*)::int n from watchlist_entries`)
ok('B sees the shared watchlist', r.rows[0]?.n === 1)
r = await as(C, `select count(*)::int n from watchlist_entries`)
ok("C sees nothing of A's watchlist", r.rows[0]?.n === 0)
r = await as(A, `insert into watchlist_entries (household_id, movie_id, added_by) values ($1, $2, $3)`, [hid, midC, A])
ok("Watchlist can't reference another household's movie", !!r.error, r.error)

// --- watched (incl. unknown date, rewatches)
r = await as(B, `insert into watched_records (household_id, movie_id, watched_on, added_by) values ($1, $2, '2020-05-01', $3)`, [hid, mid, B])
ok('B logs a dated viewing', !r.error, r.error)
r = await as(A, `insert into watched_records (household_id, movie_id, watched_on, added_by) values ($1, $2, null, $3)`, [hid, mid, A])
ok('A logs a viewing with no date (rewatch)', !r.error, r.error)
r = await as(C, `delete from watched_records returning *`)
ok("C cannot delete A/B's history", r.rows.length === 0)

// --- ratings
r = await as(A, `insert into movie_ratings (household_id, movie_id, user_id, tier, review) values ($1, $2, $3, 'S', 'Loved it')`, [hid, mid, A])
ok('A rates S', !r.error, r.error)
r = await as(B, `insert into movie_ratings (household_id, movie_id, user_id, tier) values ($1, $2, $3, 'D')`, [hid, mid, A])
ok("B cannot write a rating as A", !!r.error, r.error)
r = await as(B, `update movie_ratings set tier = 'D' where user_id = '${A}' returning *`)
ok("B cannot change A's rating", r.rows.length === 0)
r = await as(B, `insert into movie_ratings (household_id, movie_id, user_id, tier) values ($1, $2, $3, 'B')
                 on conflict (movie_id, user_id) do update set tier = excluded.tier`, [hid, mid, B])
ok('B rates independently (upsert)', !r.error, r.error)
r = await as(B, `insert into movie_ratings (household_id, movie_id, user_id, tier) values ($1, $2, $3, 'A')
                 on conflict (movie_id, user_id) do update set tier = excluded.tier`, [hid, mid, B])
ok('B updates own rating via upsert', !r.error, r.error)
r = await as(A, `select user_id, tier from movie_ratings order by tier`)
ok('A sees both ratings, own unchanged', r.rows.length === 2 && r.rows.some((x) => x.user_id === A && x.tier === 'S'), JSON.stringify(r.rows))
r = await as(A, `insert into movie_ratings (household_id, movie_id, user_id, tier) values ($1, $2, $3, 'X')`, [hid, mid, A])
ok('Invalid tier rejected', !!r.error)
r = await as(C, `select count(*)::int n from movie_ratings`)
ok('C cannot read the household ratings', r.rows[0]?.n === 0)
r = await as(B, `delete from movie_ratings where user_id = '${A}' returning *`)
ok("B cannot delete A's rating", r.rows.length === 0)


// --- food places
r = await as(A, `insert into food_places (household_id, google_place_id, name, cuisine, price_level, added_by) values ($1, 'ChIJabc', 'Ramen Bar', 'Ramen', 2, $2) returning id`, [hid, A])
ok('A adds a food place', !r.error, r.error)
const pid = r.rows[0]?.id
r = await as(B, `insert into food_places (household_id, google_place_id, name, added_by) values ($1, 'ChIJabc', 'Ramen Bar', $2)`, [hid, B])
ok('Same Google place cannot be added twice to a household', /duplicate|unique/.test(r.error ?? ''), r.error)
r = await as(B, `insert into food_places (household_id, name, added_by) values ($1, 'Street stall', $2), ($1, 'Another stall', $2)`, [hid, B])
ok('Places added by hand (no Google ID) are allowed', !r.error, r.error)
r = await as(A, `insert into food_places (household_id, name, price_level, added_by) values ($1, 'Pricey', 5, $2)`, [hid, A])
ok('Price level above 4 is rejected', !!r.error, r.error)
r = await as(C, `select id from food_places`)
ok("C cannot see A's places", r.rows.length === 0, r.error)
r = await as(C, `insert into food_places (household_id, name, added_by) values ($1, 'Intruder', $2)`, [hid, C])
ok("C cannot add places to A's household", !!r.error, r.error)
r = await as(B, `insert into food_places (household_id, name, added_by) values ($1, 'Fake', $2)`, [hid, A])
ok('B cannot add a place pretending to be A', !!r.error, r.error)
r = await as(B, `update food_places set notes = 'Book ahead' where id = $1 returning id`, [pid])
ok('B edits a shared place', r.rows.length === 1, r.error)

r = await as(B, `insert into food_visits (household_id, place_id, visited_on, added_by) values ($1, $2, null, $3)`, [hid, pid, B])
ok('B logs a visit with no date', !r.error, r.error)
r = await as(C, `insert into food_places (household_id, name, added_by) values ($1, 'C place', $2) returning id`, [hidC, C])
const pidC = r.rows[0]?.id
r = await as(A, `insert into food_visits (household_id, place_id, added_by) values ($1, $2, $3)`, [hid, pidC, A])
ok("A visit can't reference another household's place", !!r.error, r.error)

const okPath = `${hid}/${A}/p1.jpg`
r = await as(A, `insert into food_ratings (household_id, place_id, user_id, tier, review, photos) values ($1, $2, $3, 'S', 'Broth!', $4)`, [hid, pid, A, [okPath]])
ok('A rates a place with a photo', !r.error, r.error)
r = await as(B, `insert into food_ratings (household_id, place_id, user_id, tier, photos) values ($1, $2, $3, 'B', $4)`, [hid, pid, B, [okPath]])
ok("B cannot attach A's photo to their rating", /own folder/.test(r.error ?? ''), r.error)
r = await as(B, `insert into food_ratings (household_id, place_id, user_id, tier, photos) values ($1, $2, $3, 'B', $4)`, [hid, pid, B, [`${hid}/${B}/1.jpg`, `${hid}/${B}/2.jpg`, `${hid}/${B}/3.jpg`, `${hid}/${B}/4.jpg`, `${hid}/${B}/5.jpg`]])
ok('More than 4 photos is rejected', !!r.error, r.error)
r = await as(B, `insert into food_ratings (household_id, place_id, user_id, tier) values ($1, $2, $3, 'B')`, [hid, pid, B])
ok('B rates independently', !r.error, r.error)
r = await as(B, `update food_ratings set tier = 'D' where user_id = '${A}' returning *`)
ok("B cannot change A's place rating", r.rows.length === 0)
r = await as(C, `select count(*)::int n from food_ratings`)
ok('C cannot read the household place ratings', r.rows[0]?.n === 0)

// --- review photos in Storage
r = await db.query(`select public, allowed_mime_types from storage.buckets where id = 'food-photos'`)
ok('food-photos bucket exists and is private', r.rows.length === 1 && r.rows[0].public === false)
r = await as(A, `insert into storage.objects (bucket_id, name) values ('food-photos', $1)`, [okPath])
ok('A uploads into own folder', !r.error, r.error)
r = await as(B, `insert into storage.objects (bucket_id, name) values ('food-photos', $1)`, [`${hid}/${A}/sneaky.jpg`])
ok("B cannot upload into A's folder", !!r.error, r.error)
r = await as(C, `insert into storage.objects (bucket_id, name) values ('food-photos', $1)`, [`${hid}/${C}/x.jpg`])
ok("C cannot upload into A's household", !!r.error, r.error)
r = await as(C, `insert into storage.objects (bucket_id, name) values ('food-photos', $1)`, [`not-a-uuid/${C}/x.jpg`])
ok('Malformed folder is rejected', !!r.error, r.error)
r = await as(B, `select name from storage.objects where bucket_id = 'food-photos'`)
ok("B sees A's household photos", r.rows.length === 1, r.error)
r = await as(C, `select name from storage.objects where bucket_id = 'food-photos'`)
ok("C sees none of A's household photos", r.rows.length === 0, r.error)
r = await as(C, `delete from storage.objects returning id`)
ok("C cannot delete A's household photos", r.rows.length === 0, r.error)

r = await as(A, `delete from food_places where id = $1 returning id`, [pid])
ok('A deletes the place (cascades visits and ratings)', r.rows.length === 1, r.error)
r = await as(B, `select count(*)::int n from food_ratings`)
ok('Ratings went with the place', r.rows[0]?.n === 0)

// --- date ideas
r = await as(A, `insert into food_places (household_id, name, added_by) values ($1, 'Pasta bar', $2) returning id`, [hid, A])
const placeForDate = r.rows[0]?.id
r = await as(A, `insert into date_ideas (household_id, title, category, cost_level, duration, food_place_id, added_by) values ($1, 'Pasta night out', 'Food & drink', 2, 'evening', $2, $3) returning id`, [hid, placeForDate, A])
ok('A adds a date idea linked to a food place', !r.error, r.error)
const iid = r.rows[0]?.id
r = await as(A, `insert into date_ideas (household_id, title, food_place_id, added_by) values ($1, 'Sneaky link', $2, $3)`, [hid, pidC, A])
ok("An idea can't link another household's food place", !!r.error, r.error)
r = await as(B, `insert into date_ideas (household_id, title, cost_level, added_by) values ($1, 'Free picnic', 0, $2)`, [hid, B])
ok('Free (cost 0) ideas are allowed', !r.error, r.error)
r = await as(B, `insert into date_ideas (household_id, title, duration, added_by) values ($1, 'Bad', 'fortnight', $2)`, [hid, B])
ok('Unknown duration is rejected', !!r.error, r.error)
r = await as(B, `insert into date_ideas (household_id, title, link, added_by) values ($1, 'Bad link', 'javascript:alert(1)', $2)`, [hid, B])
ok('Non-http links are rejected', !!r.error, r.error)
r = await as(C, `select id from date_ideas`)
ok("C cannot see A's ideas", r.rows.length === 0, r.error)
r = await as(C, `insert into date_ideas (household_id, title, added_by) values ($1, 'Intruder', $2)`, [hid, C])
ok("C cannot add ideas to A's household", !!r.error, r.error)
r = await as(B, `insert into date_completions (household_id, idea_id, done_on, added_by) values ($1, $2, null, $3)`, [hid, iid, B])
ok('B marks an idea done (no date)', !r.error, r.error)
r = await as(A, `insert into date_ratings (household_id, idea_id, user_id, tier, photos) values ($1, $2, $3, 'A', $4)`, [hid, iid, A, [`${hid}/${A}/d1.jpg`]])
ok('A rates a date with a photo', !r.error, r.error)
r = await as(B, `insert into date_ratings (household_id, idea_id, user_id, tier, photos) values ($1, $2, $3, 'B', $4)`, [hid, iid, B, [`${hid}/${A}/d1.jpg`]])
ok("B cannot attach A's photo to their date rating", /own folder/.test(r.error ?? ''), r.error)
r = await as(B, `update date_ratings set tier = 'D' where user_id = '${A}' returning *`)
ok("B cannot change A's date rating", r.rows.length === 0)
r = await as(A, `insert into storage.objects (bucket_id, name) values ('date-photos', $1)`, [`${hid}/${A}/d1.jpg`])
ok('A uploads a date photo into own folder', !r.error, r.error)
r = await as(C, `select name from storage.objects where bucket_id = 'date-photos'`)
ok("C sees none of A's date photos", r.rows.length === 0, r.error)
await as(A, `delete from food_places where id = $1`, [placeForDate])
r = await as(A, `select food_place_id from date_ideas where id = $1`, [iid])
ok('Deleting the food place keeps the idea and clears the link', r.rows.length === 1 && r.rows[0].food_place_id === null, r.error)
r = await as(B, `delete from date_ideas where id = $1 returning id`, [iid])
ok('B deletes the idea (cascades completions and ratings)', r.rows.length === 1, r.error)
r = await as(A, `select count(*)::int n from date_ratings`)
ok('Date ratings went with the idea', r.rows[0]?.n === 0)

// --- tasks
// The next-due cases are shared with the client's unit tests (src/lib/nextDueCases.json).
const cases = JSON.parse(readFileSync('src/lib/nextDueCases.json', 'utf8'))
let nextOk = 0
for (const c of cases) {
  r = await as(A, `select task_next_due($1, $2, $3, $4, $5)::text as d`, [c.due, c.anchor, c.unit, c.every, c.today])
  if (r.rows[0]?.d === c.next) nextOk++
  else console.log(`      next due "${c.name}": got ${r.rows[0]?.d ?? r.error}, expected ${c.next}`)
}
ok(`task_next_due matches all ${cases.length} shared cases`, nextOk === cases.length)

r = await as(A, `insert into tasks (household_id, title, for_user, added_by) values ($1, 'Call the plumber', $2, $3) returning id`, [hid, B, A])
ok('A adds a one-off task for B', !r.error, r.error)
const tOne = r.rows[0]?.id
r = await as(A, `insert into tasks (household_id, title, for_user, added_by) values ($1, 'For a stranger', $2, $3)`, [hid, C, A])
ok('A task cannot be for someone outside the household', /not in this household/.test(r.error ?? ''), r.error)
r = await as(A, `insert into tasks (household_id, title, repeat_unit, added_by) values ($1, 'Water plants', 'week', $2)`, [hid, A])
ok('A repeat needs a due date', /repeat_needs_due/.test(r.error ?? ''), r.error)
r = await as(A, `insert into tasks (household_id, title, due_on, repeat_unit, added_by) values ($1, 'Bad unit', '2026-12-01', 'fortnight', $2)`, [hid, A])
ok('Unknown repeat unit is rejected', !!r.error, r.error)
r = await as(A, `insert into tasks (household_id, title, added_by) values ($1, '', $2)`, [hid, A])
ok('Empty task title is rejected', !!r.error, r.error)
r = await as(C, `select id from tasks`)
ok("C sees none of A's tasks", r.rows.length === 0, r.error)
r = await as(C, `insert into tasks (household_id, title, added_by) values ($1, 'Intruder', $2)`, [hid, C])
ok("C cannot add tasks to A's household", !!r.error, r.error)
r = await as(C, `select complete_task($1, null, '2026-12-05')`, [tOne])
ok("C cannot tick A's task", !!r.error || r.rows[0]?.complete_task === false, r.error)

r = await as(B, `select complete_task($1, null, '2026-12-05') as done`, [tOne])
ok('B ticks off a one-off task', r.rows[0]?.done === true, r.error)
r = await as(A, `select done_at is not null as done, done_by from tasks where id = $1`, [tOne])
ok('The one-off task is done, by B', r.rows[0]?.done === true && r.rows[0]?.done_by === B, JSON.stringify(r.rows))
r = await as(A, `select complete_task($1, null, '2026-12-05') as done`, [tOne])
ok('Ticking a done one-off again does nothing', r.rows[0]?.done === false, r.error)
r = await as(A, `select id from task_completions where task_id = $1`, [tOne])
ok('Only one completion was recorded', r.rows.length === 1, JSON.stringify(r.rows))
const cOne = r.rows[0]?.id
r = await as(A, `select undo_task_completion($1) as undone`, [cOne])
ok('A reopens the task', r.rows[0]?.undone === true, r.error)
r = await as(A, `select done_at, done_by, (select count(*)::int from task_completions where task_id = $1) n from tasks where id = $1`, [tOne])
ok('Reopened: not done, no completions left', r.rows[0]?.done_at === null && r.rows[0]?.done_by === null && r.rows[0]?.n === 0, JSON.stringify(r.rows))

r = await as(A, `update tasks set done_at = now(), done_by = $2 where id = $1 returning id`, [tOne, B])
ok('A cannot record a tick as B', /as yourself/.test(r.error ?? ''), r.error)
r = await as(A, `insert into task_completions (household_id, task_id, done_by) values ($1, $2, $3)`, [hid, tOne, B])
ok('A cannot add a completion as B', !!r.error, r.error)

r = await as(B, `insert into tasks (household_id, title, due_on, repeat_unit, repeat_anchor, added_by) values ($1, 'Bins out', '2026-12-01', 'week', '2026-12-01', $2) returning id`, [hid, B])
ok('B adds a weekly task', !r.error, r.error)
const tWeek = r.rows[0]?.id
r = await as(A, `select complete_task($1, '2026-12-01', '2026-12-05') as done`, [tWeek])
ok('A ticks the overdue weekly task', r.rows[0]?.done === true, r.error)
r = await as(B, `select complete_task($1, '2026-12-01', '2026-12-05') as done`, [tWeek])
ok('B ticking the same (stale) date at once does nothing', r.rows[0]?.done === false, r.error)
r = await as(A, `select due_on::text d, done_at from tasks where id = $1`, [tWeek])
ok('Weekly task moved once, past today, and stays open', r.rows[0]?.d === '2026-12-08' && r.rows[0]?.done_at === null, JSON.stringify(r.rows))
r = await as(A, `select complete_task($1, '2026-12-08', '2026-12-05') as done`, [tWeek])
ok('A ticks the next one early', r.rows[0]?.done === true, r.error)
r = await as(A, `select id, due_on::text d from task_completions where task_id = $1 order by done_at, id`, [tWeek])
ok('Each tick keeps the date it fulfilled', r.rows.map((x) => x.d).join() === '2026-12-01,2026-12-08', JSON.stringify(r.rows))
const [cW1, cW2] = r.rows.map((x) => x.id)
r = await as(A, `select undo_task_completion($1) as undone`, [cW1])
ok('Undoing an older tick is refused', r.rows[0]?.undone === false, r.error)
r = await as(B, `select undo_task_completion($1) as undone`, [cW2])
ok('B undoes the latest tick', r.rows[0]?.undone === true, r.error)
r = await as(A, `select due_on::text d from tasks where id = $1`, [tWeek])
ok('Undo puts the due date back', r.rows[0]?.d === '2026-12-08', JSON.stringify(r.rows))
r = await as(A, `update tasks set done_at = now(), done_by = $2 where id = $1`, [tWeek, A])
ok('A repeating task cannot be marked done', /repeat_never_done/.test(r.error ?? ''), r.error)

r = await as(A, `insert into tasks (household_id, title, due_on, repeat_unit, repeat_anchor, added_by) values ($1, 'Pay rent', '2027-01-31', 'month', '2027-01-31', $2) returning id`, [hid, A])
const tMonth = r.rows[0]?.id
await as(A, `select complete_task($1, '2027-01-31', '2027-01-31')`, [tMonth])
await as(B, `select complete_task($1, '2027-02-28', '2027-02-28')`, [tMonth])
r = await as(A, `select due_on::text d from tasks where id = $1`, [tMonth])
ok('Monthly task: 31 Jan → 28 Feb → 31 Mar', r.rows[0]?.d === '2027-03-31', JSON.stringify(r.rows))

r = await as(B, `delete from tasks where id = $1 returning id`, [tWeek])
ok('B deletes a task', r.rows.length === 1, r.error)
r = await as(A, `select count(*)::int n from task_completions where task_id = $1`, [tWeek])
ok('Its completions went with it', r.rows[0]?.n === 0)

// --- calendar
r = await as(A, `insert into date_ideas (household_id, title, added_by) values ($1, 'Cinema night', $2) returning id`, [hid, A])
const ideaForEvent = r.rows[0]?.id
r = await as(C, `insert into date_ideas (household_id, title, added_by) values ($1, 'Their idea', $2) returning id`, [hidC, C])
const ideaC = r.rows[0]?.id
r = await as(A, `insert into calendar_events (household_id, title, starts_on, start_time, end_time, date_idea_id, added_by) values ($1, 'Cinema', '2027-01-14', '19:30', '22:00', $2, $3) returning id`, [hid, ideaForEvent, A])
ok('A adds a timed event linked to a date idea', !r.error, r.error)
const evId = r.rows[0]?.id
r = await as(B, `insert into calendar_events (household_id, title, starts_on, ends_on, category, added_by) values ($1, 'Lake trip', '2027-02-12', '2027-02-14', 'travel', $2)`, [hid, B])
ok('B adds an all-day trip over three days', !r.error, r.error)
r = await as(B, `insert into calendar_events (household_id, title, starts_on, repeat_unit, category, for_user, added_by) values ($1, 'Alex birthday', '1994-02-28', 'year', 'birthday', $2, $3)`, [hid, A, B])
ok('B adds a yearly birthday for A', !r.error, r.error)
r = await as(A, `insert into calendar_events (household_id, title, starts_on, for_user, added_by) values ($1, 'Stranger', '2027-01-01', $2, $3)`, [hid, C, A])
ok('An event cannot be for someone outside the household', /not in this household/.test(r.error ?? ''), r.error)
r = await as(A, `insert into calendar_events (household_id, title, starts_on, date_idea_id, added_by) values ($1, 'Sneaky', '2027-01-01', $2, $3)`, [hid, ideaC, A])
ok("An event cannot link another household's date idea", /does not belong/.test(r.error ?? ''), r.error)
r = await as(A, `insert into calendar_events (household_id, title, starts_on, ends_on, added_by) values ($1, 'Backwards', '2027-01-05', '2027-01-04', $2)`, [hid, A])
ok('End date before start date is rejected', /ends_after_start/.test(r.error ?? ''), r.error)
r = await as(A, `insert into calendar_events (household_id, title, starts_on, start_time, end_time, added_by) values ($1, 'Time travel', '2027-01-05', '20:00', '19:00', $2)`, [hid, A])
ok('End time before start time on one day is rejected', /end_time_after_start/.test(r.error ?? ''), r.error)
r = await as(A, `insert into calendar_events (household_id, title, starts_on, ends_on, start_time, end_time, added_by) values ($1, 'Overnight', '2027-01-05', '2027-01-06', '22:00', '02:00', $2)`, [hid, A])
ok('An overnight event may end at an earlier clock time', !r.error, r.error)
r = await as(A, `insert into calendar_events (household_id, title, starts_on, end_time, added_by) values ($1, 'No start', '2027-01-05', '10:00', $2)`, [hid, A])
ok('An end time needs a start time', /end_time_needs_start/.test(r.error ?? ''), r.error)
r = await as(A, `insert into calendar_events (household_id, title, starts_on, repeat_until, added_by) values ($1, 'Until what', '2027-01-05', '2027-06-01', $2)`, [hid, A])
ok('repeat_until needs a repeat', /until_needs_repeat/.test(r.error ?? ''), r.error)
r = await as(A, `insert into calendar_events (household_id, title, starts_on, repeat_unit, added_by) values ($1, 'Daily', '2027-01-05', 'day', $2)`, [hid, A])
ok('Unknown repeat unit is rejected', !!r.error, r.error)
r = await as(A, `insert into calendar_events (household_id, title, starts_on, category, added_by) values ($1, 'Odd', '2027-01-05', 'gym', $2)`, [hid, A])
ok('Unknown category is rejected', !!r.error, r.error)
r = await as(A, `insert into calendar_events (household_id, title, starts_on, added_by) values ($1, 'As B', '2027-01-05', $2)`, [hid, B])
ok('A cannot add an event as B', !!r.error, r.error)
r = await as(C, `select id from calendar_events`)
ok("C sees none of A's events", r.rows.length === 0, r.error)
r = await as(C, `update calendar_events set title = 'Hacked' where id = $1 returning id`, [evId])
ok("C cannot change A's events", r.rows.length === 0, r.error)
r = await as(B, `update calendar_events set title = 'Cinema + dinner' where id = $1 returning id`, [evId])
ok("B edits A's event", r.rows.length === 1, r.error)
await as(A, `delete from date_ideas where id = $1`, [ideaForEvent])
r = await as(A, `select date_idea_id from calendar_events where id = $1`, [evId])
ok('Deleting the date idea keeps the event and clears the link', r.rows.length === 1 && r.rows[0].date_idea_id === null, r.error)
r = await as(B, `delete from calendar_events where id = $1 returning id`, [evId])
ok('B deletes an event', r.rows.length === 1, r.error)

// --- renovation
r = await as(A, `insert into renovation_rooms (household_id, name, budget_cents, added_by) values ($1, 'Kitchen', 480000, $2) returning id`, [hid, A])
ok('A adds a room with a budget', !r.error, r.error)
const roomK = r.rows[0]?.id
r = await as(B, `insert into renovation_rooms (household_id, name, added_by) values ($1, 'kitchen', $2)`, [hid, B])
ok('Room names are unique per household (any case)', !!r.error, r.error)
r = await as(C, `insert into renovation_rooms (household_id, name, added_by) values ($1, 'Kitchen', $2) returning id`, [hidC, C])
ok('Another household can use the same room name', !r.error, r.error)
const roomC = r.rows[0]?.id
r = await as(A, `insert into renovation_rooms (household_id, name, budget_cents, added_by) values ($1, 'Minus', -1, $2)`, [hid, A])
ok('A negative budget is rejected', !!r.error, r.error)
r = await as(B, `insert into renovation_items (household_id, room_id, name, budget_cents, added_by) values ($1, $2, 'Fridge', 150000, $3) returning id`, [hid, roomK, B])
ok('B adds an item to the room', !r.error, r.error)
const itemF = r.rows[0]?.id
r = await as(A, `insert into renovation_items (household_id, room_id, name, added_by) values ($1, $2, 'Sneaky', $3)`, [hid, roomC, A])
ok("An item cannot go in another household's room", /does not belong/.test(r.error ?? ''), r.error)
r = await as(A, `insert into renovation_products (household_id, item_id, name, price_cents, link, photo, added_by) values ($1, $2, 'Fridge X', 129900, 'https://shop.example/x', $3, $4) returning id`, [hid, itemF, `${hid}/${A}/x.jpg`, A])
ok('A adds an option with a price, link and photo', !r.error, r.error)
const prodX = r.rows[0]?.id
r = await as(A, `insert into renovation_products (household_id, item_id, name, added_by) values ($1, $2, 'Fridge Y', $3) returning id`, [hid, itemF, A])
const prodY = r.rows[0]?.id
r = await as(A, `insert into renovation_products (household_id, item_id, name, photo, added_by) values ($1, $2, 'Bad photo', $3, $4)`, [hid, itemF, `${hidC}/${A}/x.jpg`, A])
ok("An option photo must be in this household's folder", /photo path/.test(r.error ?? ''), r.error)
r = await as(A, `insert into renovation_products (household_id, item_id, name, link, added_by) values ($1, $2, 'Bad link', 'javascript:alert(1)', $3)`, [hid, itemF, A])
ok('An option link must be http(s)', !!r.error, r.error)
r = await as(B, `update renovation_items set chosen_product_id = $2 where id = $1 returning id`, [itemF, prodX])
ok('B chooses an option', r.rows.length === 1, r.error)
r = await as(B, `insert into renovation_items (household_id, room_id, name, added_by) values ($1, $2, 'Oven', $3) returning id`, [hid, roomK, B])
const itemO = r.rows[0]?.id
r = await as(B, `update renovation_items set chosen_product_id = $2 where id = $1`, [itemO, prodY])
ok("An item cannot choose another item's option", /one of this item/.test(r.error ?? ''), r.error)
r = await as(A, `update renovation_items set bought_on = '2027-01-10' where id = $1`, [itemO])
ok('A bought date needs the amount paid', /bought_date_needs_paid/.test(r.error ?? ''), r.error)
r = await as(A, `update renovation_items set paid_cents = 125000, bought_on = '2027-01-10' where id = $1 returning id`, [itemF])
ok('A marks the item bought', r.rows.length === 1, r.error)
r = await as(A, `insert into renovation_wants (household_id, item_id, user_id, must_have) values ($1, $2, $3, 'Freezer at the bottom')`, [hid, itemF, A])
ok('A notes a must-have', !r.error, r.error)
r = await as(A, `insert into renovation_wants (household_id, item_id, user_id, nice_to_have) values ($1, $2, $3, 'Ice maker')`, [hid, itemF, B])
ok("An import can fill in B's wants too", !r.error, r.error)
r = await as(A, `insert into renovation_wants (household_id, item_id, user_id, must_have) values ($1, $2, $3, 'x')`, [hid, itemF, A])
ok('One set of wants per person per item', !!r.error, r.error)
r = await as(A, `insert into renovation_wants (household_id, item_id, user_id, must_have) values ($1, $2, $3, 'x')`, [hid, itemO, C])
ok('Wants cannot be for someone outside the household', /not in this household/.test(r.error ?? ''), r.error)
r = await as(C, `select (select count(*) from renovation_items) + (select count(*) from renovation_products) + (select count(*) from renovation_wants) as n`)
ok("C sees none of A's renovation", Number(r.rows[0]?.n) === 0, r.error)
r = await as(C, `update renovation_rooms set budget_cents = 0 where id = $1 returning id`, [roomK])
ok("C cannot change A's rooms", r.rows.length === 0, r.error)
r = await as(B, `delete from renovation_products where id = $1 returning id`, [prodX])
ok('B deletes the chosen option', r.rows.length === 1, r.error)
r = await as(A, `select chosen_product_id, paid_cents from renovation_items where id = $1`, [itemF])
ok('Deleting the chosen option clears the choice and keeps what was paid', r.rows[0]?.chosen_product_id === null && Number(r.rows[0]?.paid_cents) === 125000, r.error)
await as(B, `update renovation_items set chosen_product_id = $2 where id = $1`, [itemO, null])
r = await as(A, `insert into renovation_products (household_id, item_id, name, added_by) values ($1, $2, 'Oven Z', $3) returning id`, [hid, itemO, A])
await as(A, `update renovation_items set chosen_product_id = $2 where id = $1`, [itemO, r.rows[0]?.id])
r = await as(A, `delete from renovation_rooms where id = $1 returning id`, [roomK])
ok('A deletes the room (with a chosen option inside)', r.rows.length === 1, r.error)
r = await as(B, `select (select count(*) from renovation_items) + (select count(*) from renovation_products) + (select count(*) from renovation_wants) as n`)
ok('Items, options and wants went with the room', Number(r.rows[0]?.n) === 0, r.error)
r = await db.query(`select public from storage.buckets where id = 'renovation-photos'`)
ok('renovation-photos bucket exists and is private', r.rows.length === 1 && r.rows[0].public === false)
r = await as(B, `insert into storage.objects (bucket_id, name) values ('renovation-photos', $1)`, [`${hid}/${A}/sneaky.jpg`])
ok("B cannot upload into A's renovation folder", !!r.error, r.error)

// --- expenses
const exp = (who, cols, vals) => as(who, `insert into expenses (household_id, added_by, ${cols}) values ($1, $2, ${vals.map((_, i) => '$' + (i + 3)).join(', ')}) returning id`, [hid, who, ...vals])
r = await exp(A, 'description, amount_cents, spent_on, paid_by, category, split, other_share_cents', ['Groceries', 8001, '2026-12-06', A, 'groceries', 'equal', 4000])
ok('A adds an equal split (odd cent either way)', !r.error, r.error)
const expA = r.rows[0]?.id
r = await exp(B, 'description, amount_cents, spent_on, paid_by, split, other_share_cents', ['Dinner', 6000, '2026-12-06', B, 'equal', 2000])
ok('An equal split must be half', /share_matches_split/.test(r.error ?? ''), r.error)
r = await exp(B, 'description, amount_cents, spent_on, paid_by, split, other_share_cents', ['Gift for A', 3000, '2026-12-06', B, 'other', 3000])
ok('B adds something bought for A', !r.error, r.error)
r = await exp(B, 'description, amount_cents, spent_on, paid_by, split, other_share_cents', ['Lunch', 1500, '2026-12-06', B, 'none', 0])
ok('B adds a not-shared expense', !r.error, r.error)
r = await exp(B, 'description, amount_cents, spent_on, paid_by, split, other_share_cents', ['Too much', 1500, '2026-12-06', B, 'custom', 1600])
ok("A custom share can't exceed the amount", /share_within_amount/.test(r.error ?? ''), r.error)
r = await exp(A, 'description, amount_cents, spent_on, paid_by, split, other_share_cents', ['Free', 0, '2026-12-06', A, 'none', 0])
ok('A zero amount is rejected', !!r.error, r.error)
r = await exp(A, 'description, amount_cents, spent_on, paid_by, split, other_share_cents', ['Stranger', 100, '2026-12-06', C, 'none', 0])
ok('The payer must be in the household', /not in this household/.test(r.error ?? ''), r.error)
r = await exp(A, 'description, amount_cents, spent_on, paid_by, split, other_share_cents, category', ['Odd', 100, '2026-12-06', A, 'none', 0, 'renovation'])
ok('Unknown category is rejected', !!r.error, r.error)
r = await exp(A, 'description, amount_cents, spent_on, paid_by, split, other_share_cents, receipt', ['Receipt', 100, '2026-12-06', A, 'none', 0, `${hidC}/${A}/r.jpg`])
ok("A receipt must be in this household's folder", /receipt path/.test(r.error ?? ''), r.error)
r = await as(A, `insert into expenses (household_id, added_by, description, amount_cents, spent_on, paid_by, split, other_share_cents) values ($1, $2, 'As B', 100, '2026-12-06', $2, 'none', 0)`, [hid, B])
ok('A cannot add an expense as B', !!r.error, r.error)
r = await as(B, `insert into settlements (household_id, amount_cents, paid_by, paid_to, settled_on, added_by) values ($1, 1000, $2, $3, '2026-12-07', $2) returning id`, [hid, B, A])
ok('B records paying A back', !r.error, r.error)
const setId = r.rows[0]?.id
r = await as(B, `insert into settlements (household_id, amount_cents, paid_by, paid_to, settled_on, added_by) values ($1, 1000, $2, $2, '2026-12-07', $2)`, [hid, B])
ok("A settlement can't be to yourself", /two_people/.test(r.error ?? ''), r.error)
r = await as(B, `insert into settlements (household_id, amount_cents, paid_by, paid_to, settled_on, added_by) values ($1, 1000, $2, $3, '2026-12-07', $2)`, [hid, B, C])
ok('A settlement must be between members', /both people/.test(r.error ?? ''), r.error)
r = await as(C, `select (select count(*) from expenses) + (select count(*) from settlements) as n`)
ok("C sees none of A's expenses", Number(r.rows[0]?.n) === 0, r.error)
r = await as(C, `update expenses set amount_cents = 1 where id = $1 returning id`, [expA])
ok("C cannot change A's expenses", r.rows.length === 0, r.error)
r = await as(B, `update expenses set split = 'custom', other_share_cents = 6000 where id = $1 returning id`, [expA])
ok("B edits A's expense to a custom share", r.rows.length === 1, r.error)
r = await as(A, `select coalesce(sum(case when paid_by = $1 then other_share_cents else -other_share_cents end), 0)::int n from expenses`, [A])
ok('Shares add up as stored (6000 owed to A, 3000 owed to B)', r.rows[0]?.n === 3000, r.error)
r = await as(A, `delete from settlements where id = $1 returning id`, [setId])
ok('A deletes a settlement', r.rows.length === 1, r.error)
r = await db.query(`select public from storage.buckets where id = 'receipt-photos'`)
ok('receipt-photos bucket exists and is private', r.rows.length === 1 && r.rows[0].public === false)

// --- budgets and savings goals
const bud = (who, category, startsOn, amount, hh = hid) => as(who, `insert into budgets (household_id, added_by, category, starts_on, amount_cents) values ($1, $2, $3, $4, $5) returning id`, [hh, who, category, startsOn, amount])
r = await bud(A, 'groceries', '2026-12-01', 60000)
ok('A sets a groceries budget from December', !r.error, r.error)
r = await bud(B, 'total', '2026-12-01', 250000)
ok('B sets an overall monthly budget', !r.error, r.error)
r = await bud(B, 'groceries', '2027-02-01', null)
ok('B clears the groceries budget from February (no amount)', !r.error, r.error)
r = await bud(A, 'groceries', '2026-12-01', 50000)
ok('Only one budget per category and month', /budgets_one_per_month/.test(r.error ?? ''), r.error)
r = await bud(A, 'groceries', '2026-12-15', 50000)
ok('A budget starts on the first of a month', !!r.error, r.error)
r = await bud(A, 'renovation', '2026-12-01', 50000)
ok('Unknown budget category is rejected', !!r.error, r.error)
r = await bud(A, 'fun', '2026-12-01', 0)
ok('A zero budget is rejected (clear it instead)', !!r.error, r.error)
r = await as(A, `insert into budgets (household_id, added_by, category, starts_on, amount_cents) values ($1, $2, 'fun', '2026-12-01', 100)`, [hid, B])
ok('A cannot set a budget as B', !!r.error, r.error)
r = await as(A, `insert into budgets (household_id, added_by, category, starts_on, amount_cents) values ($1, $2, 'fun', '2026-12-01', 100) on conflict (household_id, category, starts_on) do update set amount_cents = excluded.amount_cents returning id`, [hid, A])
ok('A upserts a budget for a month', r.rows.length === 1, r.error)
r = await as(A, `insert into budgets (household_id, added_by, category, starts_on, amount_cents) values ($1, $2, 'fun', '2026-12-01', 900) on conflict (household_id, category, starts_on) do update set amount_cents = excluded.amount_cents returning amount_cents`, [hid, A])
ok('Upserting the same month replaces the amount', Number(r.rows[0]?.amount_cents) === 900, r.error)
r = await as(C, `select count(*)::int n from budgets`)
ok("C sees none of A's budgets", r.rows[0]?.n === 0, r.error)
r = await bud(C, 'fun', '2026-12-01', 100)
ok("C cannot add a budget to A's household", !!r.error, r.error)

r = await as(A, `insert into savings_goals (household_id, added_by, name, target_cents, target_date, start_cents, color) values ($1, $2, 'Wedding', 3000000, '2028-06-01', 500000, 'rose') returning id`, [hid, A])
ok('A adds a savings goal', !r.error, r.error)
const goalW = r.rows[0]?.id
r = await as(A, `insert into savings_goals (household_id, added_by, name, target_cents) values ($1, $2, 'Nothing', 0)`, [hid, A])
ok('A goal needs a target above zero', !!r.error, r.error)
r = await as(A, `insert into savings_goals (household_id, added_by, name, target_cents, color) values ($1, $2, 'Odd', 100, 'neon')`, [hid, A])
ok('Unknown goal colour is rejected', !!r.error, r.error)
r = await as(C, `insert into savings_goals (household_id, added_by, name, target_cents) values ($1, $2, 'Their goal', 100000) returning id`, [hidC, C])
const goalC = r.rows[0]?.id
const ent = (who, goal, amount, person, hh = hid) => as(who, `insert into goal_entries (household_id, added_by, goal_id, amount_cents, person, added_on) values ($1, $2, $3, $4, $5, '2026-12-03') returning id`, [hh, who, goal, amount, person])
r = await ent(B, goalW, 50000, B)
ok('B puts money into the wedding goal', !r.error, r.error)
r = await ent(A, goalW, -20000, A)
ok('A takes money out (a deposit paid)', !r.error, r.error)
r = await ent(A, goalW, 0, A)
ok('A zero entry is rejected', !!r.error, r.error)
r = await ent(A, goalW, 1000, C)
ok('The person must be in the household', /not in this household/.test(r.error ?? ''), r.error)
r = await ent(A, goalC, 1000, A)
ok("An entry can't point at another household's goal", /goal is not in this household/.test(r.error ?? ''), r.error)
r = await as(A, `select g.start_cents + coalesce(sum(e.amount_cents), 0) as saved from savings_goals g left join goal_entries e on e.goal_id = g.id where g.id = $1 group by g.id`, [goalW])
ok('Saved = start + entries (5000 + 500 - 200)', Number(r.rows[0]?.saved) === 530000, r.error)
r = await as(C, `select (select count(*) from savings_goals) + (select count(*) from goal_entries) as n`)
ok("C sees only their own goal", Number(r.rows[0]?.n) === 1, r.error)
r = await as(C, `update savings_goals set target_cents = 1 where id = $1 returning id`, [goalW])
ok("C cannot change A's goals", r.rows.length === 0, r.error)
r = await as(B, `update savings_goals set archived = true where id = $1 returning id`, [goalW])
ok('B archives the goal', r.rows.length === 1, r.error)
r = await as(A, `delete from savings_goals where id = $1 returning id`, [goalW])
ok('A deletes the goal', r.rows.length === 1, r.error)
r = await as(A, `select count(*)::int n from goal_entries`)
ok('Its entries went with it', r.rows[0]?.n === 0, r.error)

// --- anonymous
await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false); set role anon;`)
for (const t of ['budgets', 'savings_goals', 'goal_entries']) {
  try {
    await db.query(`select * from ${t}`)
    ok(`Anon cannot read ${t}`, false)
  } catch (e) {
    ok(`Anon cannot read ${t}`, true, e.message)
  }
}
try {
  await db.query('select * from expenses')
  ok('Anon cannot read expenses', false)
} catch (e) {
  ok('Anon cannot read expenses', true, e.message)
}
try {
  await db.query('select * from renovation_items')
  ok('Anon cannot read renovation items', false)
} catch (e) {
  ok('Anon cannot read renovation items', true, e.message)
}
try {
  await db.query('select * from calendar_events')
  ok('Anon cannot read calendar events', false)
} catch (e) {
  ok('Anon cannot read calendar events', true, e.message)
}
try {
  await db.query('select * from tasks')
  ok('Anon cannot read tasks', false)
} catch (e) {
  ok('Anon cannot read tasks', true, e.message)
}
try {
  await db.query(`select complete_task('${tOne}', null, '2026-12-05')`)
  ok('Anon cannot call complete_task()', false)
} catch (e) {
  ok('Anon cannot call complete_task()', true, e.message)
}
try {
  await db.query('select * from food_places')
  ok('Anon cannot read food places', false)
} catch (e) {
  ok('Anon cannot read food places', true, e.message)
}
try {
  await db.query('select * from movies')
  ok('Anon cannot read movies', false)
} catch (e) {
  ok('Anon cannot read movies', true, e.message)
}
try {
  const k = await db.query('select public.keepalive() as v')
  ok('Anon can call keepalive()', k.rows[0].v === 'ok')
} catch (e) {
  ok('Anon can call keepalive()', false, e.message)
}
try {
  await db.query(`select create_household('x', 'y', 'cat')`)
  ok('Anon cannot call create_household()', false)
} catch (e) {
  ok('Anon cannot call create_household()', true, e.message)
}
await db.exec('reset role')

r = await db.query(`select count(*)::int n from pg_publication_tables where pubname = 'supabase_realtime'`)
ok('Realtime publication includes the 23 tables', r.rows[0].n === 23)

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
