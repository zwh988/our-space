-- Calendar: shared events, all-day or timed, optionally over several days, optionally repeating.
--
-- Dates and times are plain wall-clock values (date + time, no time zone): "14 Jan, 19:30" means that
-- wherever the household is. Repeats (every N weeks / months / years, optionally until a date) are
-- expanded by the client for the dates on screen; there's one row per event, not per occurrence.
-- Monthly and yearly repeats keep the start date's day, clamped to shorter months.
-- An event can point at one of the household's date ideas ("Plan it" on an idea).

create table public.calendar_events (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 200),
  notes         text check (notes is null or char_length(notes) <= 2000),
  location      text check (location is null or char_length(location) <= 200),
  starts_on     date not null,
  ends_on       date, -- null = a one-day event
  start_time    time, -- null = all day
  end_time      time,
  category      text not null default 'us' check (category in ('us', 'family', 'work', 'travel', 'birthday')),
  for_user      uuid references auth.users(id) on delete set null, -- null = both of us
  repeat_unit   text check (repeat_unit is null or repeat_unit in ('week', 'month', 'year')),
  repeat_every  integer not null default 1 check (repeat_every between 1 and 99),
  repeat_until  date,
  date_idea_id  uuid references public.date_ideas(id) on delete set null,
  added_by      uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint calendar_ends_after_start check (ends_on is null or ends_on >= starts_on),
  constraint calendar_end_time_needs_start check (end_time is null or start_time is not null),
  -- On a one-day event the end time can't be before the start time.
  constraint calendar_end_time_after_start check (
    end_time is null or coalesce(ends_on, starts_on) > starts_on or end_time >= start_time
  ),
  constraint calendar_until_needs_repeat check (
    repeat_until is null or (repeat_unit is not null and repeat_until >= starts_on)
  )
);

create index on public.calendar_events (household_id, starts_on);

create trigger calendar_events_touch before update on public.calendar_events
  for each row execute function public.touch_updated_at();

-- Who it's for must be a member, and a linked date idea must be the household's own.
create or replace function public.check_event_links()
returns trigger language plpgsql as $$
begin
  if new.for_user is not null and not exists (
    select 1 from public.household_members m where m.household_id = new.household_id and m.user_id = new.for_user
  ) then
    raise exception 'that person is not in this household';
  end if;
  if new.date_idea_id is not null and not exists (
    select 1 from public.date_ideas i where i.id = new.date_idea_id and i.household_id = new.household_id
  ) then
    raise exception 'date idea does not belong to this household';
  end if;
  return new;
end;
$$;

create trigger calendar_events_links before insert or update on public.calendar_events
  for each row execute function public.check_event_links();

-- ---------------------------------------------------------------------------
-- Row Level Security: both members read and edit every event of their household
-- ---------------------------------------------------------------------------

alter table public.calendar_events enable row level security;

create policy "members read events" on public.calendar_events
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add events" on public.calendar_events
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members update events" on public.calendar_events
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete events" on public.calendar_events
  for delete to authenticated using (public.is_household_member(household_id));

grant select, insert, update, delete on public.calendar_events to authenticated;
revoke all on public.calendar_events from anon;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.calendar_events;
  end if;
end;
$$;
