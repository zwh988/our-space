-- Date ideas: an idea jar, a record of each time you did one, and one S–D rating per person.
--
-- An idea is "in the jar" until it has a completion; completions allow repeats with an optional date.
-- An idea can point at one of the household's food places (e.g. "dinner at X").
-- Photos attached to ratings live in the private Storage bucket `date-photos`, under
--   <household_id>/<user_id>/<file>
-- exactly like food review photos.

create table public.date_ideas (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 120),
  notes         text check (notes is null or char_length(notes) <= 2000),
  category      text check (category is null or char_length(category) <= 40),
  cost_level    integer check (cost_level is null or cost_level between 0 and 3), -- 0 = free
  duration      text check (duration is null or duration in ('short', 'evening', 'day', 'weekend')),
  link          text check (link is null or (char_length(link) <= 500 and link ~* '^https?://')),
  food_place_id uuid references public.food_places(id) on delete set null,
  added_by      uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.date_completions (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  idea_id      uuid not null references public.date_ideas(id) on delete cascade,
  done_on      date,
  added_by     uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);

create table public.date_ratings (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  idea_id      uuid not null references public.date_ideas(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  tier         text not null check (tier in ('S','A','B','C','D')),
  review       text check (review is null or char_length(review) <= 4000),
  photos       text[] not null default '{}' check (cardinality(photos) <= 4),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (idea_id, user_id)
);

create index on public.date_ideas (household_id);
create index on public.date_completions (household_id, done_on desc);
create index on public.date_ratings (household_id);

create trigger date_ideas_touch before update on public.date_ideas
  for each row execute function public.touch_updated_at();
create trigger date_ratings_touch before update on public.date_ratings
  for each row execute function public.touch_updated_at();

-- A linked food place must belong to the same household.
create or replace function public.check_idea_place_household()
returns trigger language plpgsql as $$
begin
  if new.food_place_id is not null and not exists (
    select 1 from public.food_places p where p.id = new.food_place_id and p.household_id = new.household_id
  ) then
    raise exception 'food place does not belong to this household';
  end if;
  return new;
end;
$$;

create trigger date_ideas_place_household before insert or update on public.date_ideas
  for each row execute function public.check_idea_place_household();

-- Rows that reference an idea must belong to the idea's household.
create or replace function public.check_idea_household()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.date_ideas i where i.id = new.idea_id and i.household_id = new.household_id) then
    raise exception 'idea does not belong to this household';
  end if;
  return new;
end;
$$;

create trigger date_completions_idea_household before insert or update on public.date_completions
  for each row execute function public.check_idea_household();
create trigger date_ratings_idea_household before insert or update on public.date_ratings
  for each row execute function public.check_idea_household();
-- Same photo-path rule as food ratings (own folder in this household).
create trigger date_ratings_photo_paths before insert or update on public.date_ratings
  for each row execute function public.check_rating_photos();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.date_ideas       enable row level security;
alter table public.date_completions enable row level security;
alter table public.date_ratings     enable row level security;

create policy "members read ideas" on public.date_ideas
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add ideas" on public.date_ideas
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members update ideas" on public.date_ideas
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete ideas" on public.date_ideas
  for delete to authenticated using (public.is_household_member(household_id));

create policy "members read completions" on public.date_completions
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add completions" on public.date_completions
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members edit completions" on public.date_completions
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members remove completions" on public.date_completions
  for delete to authenticated using (public.is_household_member(household_id));

create policy "members read date ratings" on public.date_ratings
  for select to authenticated using (public.is_household_member(household_id));
create policy "author adds date rating" on public.date_ratings
  for insert to authenticated with check (user_id = auth.uid() and public.is_household_member(household_id));
create policy "author edits date rating" on public.date_ratings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_household_member(household_id));
create policy "author removes date rating" on public.date_ratings
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.date_ideas, public.date_completions, public.date_ratings to authenticated;
revoke all on public.date_ideas, public.date_completions, public.date_ratings from anon;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.date_ideas, public.date_completions, public.date_ratings;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage: private bucket for date photos (same rules as food-photos)
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('date-photos', 'date-photos', false, 5242880, array['image/jpeg', 'image/webp', 'image/png'])
    on conflict (id) do nothing;

    execute $p$
      create policy "members read date photos" on storage.objects
        for select to authenticated
        using (bucket_id = 'date-photos' and public.is_household_folder(name))
    $p$;
    execute $p$
      create policy "members upload own date photos" on storage.objects
        for insert to authenticated
        with check (bucket_id = 'date-photos' and public.is_household_folder(name)
                    and split_part(name, '/', 2) = auth.uid()::text)
    $p$;
    execute $p$
      create policy "members delete date photos" on storage.objects
        for delete to authenticated
        using (bucket_id = 'date-photos' and public.is_household_folder(name))
    $p$;
  end if;
end;
$$;
