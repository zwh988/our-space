-- Our Space — initial schema (household + movie module)
-- Run in the Supabase SQL editor, or with `supabase db push`.
--
-- Shared records (movies, watchlist, watched history) belong to a household.
-- User-specific contributions (ratings, reviews) belong to one user inside a household.
-- Every table is protected by Row Level Security: only members of a household can see
-- or change that household's rows, and only the author can change their own rating.

-- No extensions needed: gen_random_uuid() is built into PostgreSQL 13+.

-- ---------------------------------------------------------------------------
-- Households and members
-- ---------------------------------------------------------------------------

create table public.households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 60),
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  max_members int  not null default 2 check (max_members between 1 and 10),
  created_at  timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  avatar       text not null default 'cat',
  joined_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- One household per user for now (keeps the client simple; drop this to allow more later).
create unique index household_members_one_per_user on public.household_members(user_id);

-- Security-definer helper so policies can check membership without recursive RLS.
create or replace function public.is_household_member(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.household_members
    where household_id = hid and user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- Movies (metadata copied from TMDB so the collection works when TMDB is down)
-- ---------------------------------------------------------------------------

create table public.movies (
  id                uuid primary key default gen_random_uuid(),
  household_id      uuid not null references public.households(id) on delete cascade,
  tmdb_id           integer,               -- null reserved for a future manual-entry fallback
  title             text not null,
  original_title    text,
  release_date      date,
  release_year      integer,
  overview          text,
  tagline           text,
  poster_path       text,
  backdrop_path     text,
  genres            text[] not null default '{}',
  runtime           integer,
  original_language text,
  tmdb_rating       numeric(3,1),
  created_by        uuid references auth.users(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  -- A movie exists once per household, even if both people add it.
  unique (household_id, tmdb_id)
);

create table public.watchlist_entries (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  movie_id     uuid not null references public.movies(id) on delete cascade,
  added_by     uuid references auth.users(id) on delete set null,
  added_at     timestamptz not null default now(),
  unique (household_id, movie_id)
);

-- Repeated watches are allowed: one row per viewing.
create table public.watched_records (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  movie_id     uuid not null references public.movies(id) on delete cascade,
  watched_on   date not null default current_date,
  added_by     uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);

-- One rating per person per movie; updates overwrite only that person's row.
create table public.movie_ratings (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  movie_id     uuid not null references public.movies(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  tier         text not null check (tier in ('S','A','B','C','D')),
  review       text check (review is null or char_length(review) <= 4000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (movie_id, user_id)
);

create index on public.movies (household_id);
create index on public.watchlist_entries (household_id);
create index on public.watched_records (household_id, watched_on desc);
create index on public.movie_ratings (household_id);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger movies_touch before update on public.movies
  for each row execute function public.touch_updated_at();
create trigger ratings_touch before update on public.movie_ratings
  for each row execute function public.touch_updated_at();

-- Rows that reference a movie must belong to the movie's household.
create or replace function public.check_movie_household()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.movies m where m.id = new.movie_id and m.household_id = new.household_id) then
    raise exception 'movie does not belong to this household';
  end if;
  return new;
end;
$$;

create trigger watchlist_movie_household before insert or update on public.watchlist_entries
  for each row execute function public.check_movie_household();
create trigger watched_movie_household before insert or update on public.watched_records
  for each row execute function public.check_movie_household();
create trigger ratings_movie_household before insert or update on public.movie_ratings
  for each row execute function public.check_movie_household();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.households        enable row level security;
alter table public.household_members enable row level security;
alter table public.movies            enable row level security;
alter table public.watchlist_entries enable row level security;
alter table public.watched_records   enable row level security;
alter table public.movie_ratings     enable row level security;

-- Households: members can read and rename. Creation and joining go through the RPCs below.
create policy "members read household" on public.households
  for select to authenticated using (public.is_household_member(id));
create policy "members rename household" on public.households
  for update to authenticated using (public.is_household_member(id)) with check (public.is_household_member(id));

-- Members: see the people in your household; edit only your own profile.
create policy "members read members" on public.household_members
  for select to authenticated using (public.is_household_member(household_id));
create policy "members edit own profile" on public.household_members
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_household_member(household_id));

-- Shared movie records: any member can read, add, edit and remove.
create policy "members read movies" on public.movies
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add movies" on public.movies
  for insert to authenticated with check (public.is_household_member(household_id));
create policy "members update movies" on public.movies
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete movies" on public.movies
  for delete to authenticated using (public.is_household_member(household_id));

create policy "members read watchlist" on public.watchlist_entries
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add watchlist" on public.watchlist_entries
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members remove watchlist" on public.watchlist_entries
  for delete to authenticated using (public.is_household_member(household_id));

create policy "members read watched" on public.watched_records
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add watched" on public.watched_records
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members edit watched" on public.watched_records
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members remove watched" on public.watched_records
  for delete to authenticated using (public.is_household_member(household_id));

-- Ratings: both can read; only the author can write their own.
create policy "members read ratings" on public.movie_ratings
  for select to authenticated using (public.is_household_member(household_id));
create policy "author adds rating" on public.movie_ratings
  for insert to authenticated with check (user_id = auth.uid() and public.is_household_member(household_id));
create policy "author edits rating" on public.movie_ratings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_household_member(household_id));
create policy "author removes rating" on public.movie_ratings
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Onboarding RPCs
-- ---------------------------------------------------------------------------

create or replace function public.create_household(p_name text, p_display_name text, p_avatar text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  hid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists (select 1 from household_members where user_id = auth.uid()) then
    raise exception 'already in a household';
  end if;
  insert into households (name) values (trim(p_name)) returning id into hid;
  insert into household_members (household_id, user_id, display_name, avatar)
    values (hid, auth.uid(), trim(p_display_name), coalesce(p_avatar, 'cat'));
  return hid;
end;
$$;

create or replace function public.join_household(p_invite_code text, p_display_name text, p_avatar text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  h record;
  member_count int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists (select 1 from household_members where user_id = auth.uid()) then
    raise exception 'already in a household';
  end if;
  select * into h from households where invite_code = upper(trim(p_invite_code)) for update;
  if not found then raise exception 'invite code not recognised'; end if;
  select count(*) into member_count from household_members where household_id = h.id;
  if member_count >= h.max_members then raise exception 'this household is full'; end if;
  insert into household_members (household_id, user_id, display_name, avatar)
    values (h.id, auth.uid(), trim(p_display_name), coalesce(p_avatar, 'cat'));
  return h.id;
end;
$$;

revoke all on function public.create_household(text, text, text) from public, anon;
revoke all on function public.join_household(text, text, text) from public, anon;
grant execute on function public.create_household(text, text, text) to authenticated;
grant execute on function public.join_household(text, text, text) to authenticated;
revoke all on function public.is_household_member(uuid) from public, anon;
grant execute on function public.is_household_member(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime: push changes to the other partner's devices
-- ---------------------------------------------------------------------------

-- Guarded so this step is skipped on an instance without Supabase Realtime instead of failing.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.movies, public.watchlist_entries, public.watched_records, public.movie_ratings, public.household_members;
  end if;
end;
$$;
