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

// --- anonymous
await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false); set role anon;`)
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
ok('Realtime publication includes the 5 tables', r.rows[0].n === 5)

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
