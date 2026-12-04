-- Food places: places to try and places you've been, with visits and one S–D rating per person.
--
-- Google Places is only used to find a place and show its live details. Google's terms allow
-- storing the place ID indefinitely but not its other content, so everything else here (name,
-- cuisine, area, price, notes) is the household's own, editable label.
--
-- Photos attached to reviews live in the private Storage bucket `food-photos`, under
--   <household_id>/<user_id>/<file>
-- and food_ratings.photos holds those relative paths.

create table public.food_places (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  google_place_id text check (google_place_id is null or char_length(google_place_id) <= 300),
  name            text not null check (char_length(name) between 1 and 120),
  cuisine         text check (cuisine is null or char_length(cuisine) <= 60),
  area            text check (area is null or char_length(area) <= 120),
  price_level     integer check (price_level is null or price_level between 1 and 4),
  notes           text check (notes is null or char_length(notes) <= 2000),
  added_by        uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- A Google place exists once per household. Places added by hand have no Google ID.
  unique (household_id, google_place_id)
);

-- One row per visit, so going back is recorded; the date is optional.
create table public.food_visits (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  place_id     uuid not null references public.food_places(id) on delete cascade,
  visited_on   date,
  added_by     uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);

-- One rating per person per place, updated in place. Tiers are never converted to numbers.
create table public.food_ratings (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  place_id     uuid not null references public.food_places(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  tier         text not null check (tier in ('S','A','B','C','D')),
  review       text check (review is null or char_length(review) <= 4000),
  photos       text[] not null default '{}' check (cardinality(photos) <= 4),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (place_id, user_id)
);

create index on public.food_places (household_id);
create index on public.food_visits (household_id, visited_on desc);
create index on public.food_ratings (household_id);

create trigger food_places_touch before update on public.food_places
  for each row execute function public.touch_updated_at();
create trigger food_ratings_touch before update on public.food_ratings
  for each row execute function public.touch_updated_at();

-- Rows that reference a place must belong to the place's household.
create or replace function public.check_place_household()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.food_places p where p.id = new.place_id and p.household_id = new.household_id) then
    raise exception 'place does not belong to this household';
  end if;
  return new;
end;
$$;

create trigger food_visits_place_household before insert or update on public.food_visits
  for each row execute function public.check_place_household();
create trigger food_ratings_place_household before insert or update on public.food_ratings
  for each row execute function public.check_place_household();

-- Review photos must be the author's own uploads in this household's folder.
create or replace function public.check_rating_photos()
returns trigger language plpgsql as $$
declare
  p text;
  prefix text := new.household_id::text || '/' || new.user_id::text || '/';
begin
  foreach p in array new.photos loop
    if left(p, char_length(prefix)) <> prefix or p like '%..%' or char_length(p) > 300 then
      raise exception 'photo path must be in your own folder';
    end if;
  end loop;
  return new;
end;
$$;

create trigger food_ratings_photo_paths before insert or update on public.food_ratings
  for each row execute function public.check_rating_photos();

-- ---------------------------------------------------------------------------
-- Row Level Security (same shape as the movie tables)
-- ---------------------------------------------------------------------------

alter table public.food_places  enable row level security;
alter table public.food_visits  enable row level security;
alter table public.food_ratings enable row level security;

create policy "members read places" on public.food_places
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add places" on public.food_places
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members update places" on public.food_places
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete places" on public.food_places
  for delete to authenticated using (public.is_household_member(household_id));

create policy "members read visits" on public.food_visits
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add visits" on public.food_visits
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members edit visits" on public.food_visits
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members remove visits" on public.food_visits
  for delete to authenticated using (public.is_household_member(household_id));

create policy "members read place ratings" on public.food_ratings
  for select to authenticated using (public.is_household_member(household_id));
create policy "author adds place rating" on public.food_ratings
  for insert to authenticated with check (user_id = auth.uid() and public.is_household_member(household_id));
create policy "author edits place rating" on public.food_ratings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_household_member(household_id));
create policy "author removes place rating" on public.food_ratings
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.food_places, public.food_visits, public.food_ratings to authenticated;
revoke all on public.food_places, public.food_visits, public.food_ratings from anon;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.food_places, public.food_visits, public.food_ratings;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage: private bucket for review photos
-- ---------------------------------------------------------------------------

-- True when the first folder of a Storage path is a household the caller belongs to.
create or replace function public.is_household_folder(path text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when split_part(path, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.is_household_member(split_part(path, '/', 1)::uuid)
    else false
  end;
$$;

revoke all on function public.is_household_folder(text) from public, anon;
grant execute on function public.is_household_folder(text) to authenticated;

-- Guarded so this step is skipped on an instance without Supabase Storage instead of failing.
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('food-photos', 'food-photos', false, 5242880, array['image/jpeg', 'image/webp', 'image/png'])
    on conflict (id) do nothing;

    -- Both partners can see the household's photos.
    execute $p$
      create policy "members read food photos" on storage.objects
        for select to authenticated
        using (bucket_id = 'food-photos' and public.is_household_folder(name))
    $p$;
    -- Each person uploads only into their own folder: <household>/<own user id>/...
    execute $p$
      create policy "members upload own food photos" on storage.objects
        for insert to authenticated
        with check (bucket_id = 'food-photos' and public.is_household_folder(name)
                    and split_part(name, '/', 2) = auth.uid()::text)
    $p$;
    -- Any member may delete household photos: deleting a shared place removes both people's reviews.
    execute $p$
      create policy "members delete food photos" on storage.objects
        for delete to authenticated
        using (bucket_id = 'food-photos' and public.is_household_folder(name))
    $p$;
  end if;
end;
$$;
