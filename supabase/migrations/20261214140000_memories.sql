-- Memories: moments we want to keep, with up to 10 photos, an optional date and note. Any memory can be
-- starred as a milestone (first date, moving in…); milestones get their own timeline and an anniversary
-- notification each year (when "anniversaries" is on in Notifications).
--
-- A memory can point at one thing already in the app: a movie or series, a food place, a date idea or a
-- calendar event. Deleting that thing keeps the memory and just drops the link.
--
-- Photos live in the private Storage bucket `memory-photos`, under <household_id>/<uploader's user_id>/<file>.
-- Both of us can edit any memory, so a memory may hold photos from either person.

create table public.memories (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 120),
  happened_on   date,
  note          text check (note is null or char_length(note) <= 4000),
  photos        text[] not null default '{}' check (cardinality(photos) <= 10),
  milestone     boolean not null default false,
  movie_id      uuid references public.movies(id) on delete set null,
  food_place_id uuid references public.food_places(id) on delete set null,
  date_idea_id  uuid references public.date_ideas(id) on delete set null,
  event_id      uuid references public.calendar_events(id) on delete set null,
  added_by      uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint memories_one_link check (num_nonnulls(movie_id, food_place_id, date_idea_id, event_id) <= 1),
  constraint memories_milestone_dated check (not milestone or happened_on is not null)
);

create index on public.memories (household_id, happened_on desc);

create trigger memories_touch before update on public.memories
  for each row execute function public.touch_updated_at();

-- The linked thing and every photo belong to the same household.
create or replace function public.check_memory()
returns trigger language plpgsql as $$
declare
  p text;
begin
  if new.movie_id is not null and not exists (select 1 from public.movies x where x.id = new.movie_id and x.household_id = new.household_id)
     or new.food_place_id is not null and not exists (select 1 from public.food_places x where x.id = new.food_place_id and x.household_id = new.household_id)
     or new.date_idea_id is not null and not exists (select 1 from public.date_ideas x where x.id = new.date_idea_id and x.household_id = new.household_id)
     or new.event_id is not null and not exists (select 1 from public.calendar_events x where x.id = new.event_id and x.household_id = new.household_id)
  then
    raise exception 'the linked item is not in this household';
  end if;
  foreach p in array new.photos loop
    if p !~ ('^' || new.household_id || '/[0-9a-f-]{36}/[^/]+$') then
      raise exception 'photo % is not in this household''s folder', p;
    end if;
  end loop;
  return new;
end;
$$;

create trigger memories_check before insert or update on public.memories
  for each row execute function public.check_memory();

-- ---------------------------------------------------------------------------
-- Row Level Security: both members can add, edit and delete every memory.
-- ---------------------------------------------------------------------------

alter table public.memories enable row level security;

create policy "members read memories" on public.memories
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add memories" on public.memories
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members update memories" on public.memories
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete memories" on public.memories
  for delete to authenticated using (public.is_household_member(household_id));

grant select, insert, update, delete on public.memories to authenticated;
revoke all on public.memories from anon;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.memories;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage: private bucket for memory photos (same rules as the other photo buckets)
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('memory-photos', 'memory-photos', false, 5242880, array['image/jpeg', 'image/webp', 'image/png'])
    on conflict (id) do nothing;

    execute $p$
      create policy "members read memory photos" on storage.objects
        for select to authenticated
        using (bucket_id = 'memory-photos' and public.is_household_folder(name))
    $p$;
    execute $p$
      create policy "members upload own memory photos" on storage.objects
        for insert to authenticated
        with check (bucket_id = 'memory-photos' and public.is_household_folder(name)
                    and split_part(name, '/', 2) = auth.uid()::text)
    $p$;
    execute $p$
      create policy "members delete memory photos" on storage.objects
        for delete to authenticated
        using (bucket_id = 'memory-photos' and public.is_household_folder(name))
    $p$;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Anniversary notifications for milestones, at each person's morning time.
-- ---------------------------------------------------------------------------

alter table public.notification_prefs add column anniversaries boolean not null default true;

-- 29 February milestones are remembered on 28 February in other years.
create or replace function public.same_day_of_year(d date, today date)
returns boolean language sql immutable as $$
  select to_char(d, 'MM-DD') = to_char(today, 'MM-DD')
      or (to_char(d, 'MM-DD') = '02-29' and to_char(today, 'MM-DD') = '02-28'
          and extract(day from (date_trunc('year', today) + interval '1 month 28 days')) <> 29)
$$;

create or replace function public.queue_anniversaries(now_ts timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  p record;
  m public.memories;
  local_ts timestamp;
  today date;
  years integer;
  added integer := 0;
begin
  for p in
    select np.*, hm.household_id from public.notification_prefs np
    join public.household_members hm on hm.user_id = np.user_id
    where np.anniversaries
  loop
    local_ts := now_ts at time zone p.time_zone;
    today := local_ts::date;
    continue when local_ts::time < p.morning_time or local_ts::time >= p.morning_time + interval '2 hours';
    for m in
      select * from public.memories x
       where x.household_id = p.household_id and x.milestone and x.happened_on < today
         and public.same_day_of_year(x.happened_on, today)
    loop
      years := extract(year from today)::int - extract(year from m.happened_on)::int;
      continue when years < 1;
      insert into public.notification_outbox (user_id, kind, dedupe_key, title, body, url)
      values (p.user_id, 'anniversary', 'anniv:' || m.id || ':' || p.user_id || ':' || extract(year from today),
              case when years = 1 then 'A year ago today' else years || ' years ago today' end,
              m.title, '#/explore/memories?m=' || m.id)
      on conflict (dedupe_key) do nothing;
      if found then added := added + 1; end if;
    end loop;
  end loop;
  return added;
end;
$$;

revoke all on function public.queue_anniversaries(timestamptz) from public, anon, authenticated;

create or replace function public.run_notifications(now_ts timestamptz default now())
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.queue_task_reminders(now_ts);
  perform public.queue_event_reminders(now_ts);
  perform public.queue_anniversaries(now_ts);
  if exists (
    select 1 from public.notification_outbox
     where sent_at is null and send_after <= now_ts and attempts < 5
       and (claimed_at is null or claimed_at < now_ts - interval '2 minutes')
  ) then
    perform public.kick_notify();
  end if;
  delete from public.notification_outbox where created_at < now_ts - interval '30 days';
end;
$$;

revoke all on function public.run_notifications(timestamptz) from public, anon, authenticated;
