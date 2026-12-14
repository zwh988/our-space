-- Notifications (Web Push).
--
-- Each device that turns notifications on stores its push subscription. Each person has one row of
-- preferences (which kinds, morning time, quiet hours, time zone). Notifications to send are queued in
-- `notification_outbox`; the `notify` Edge Function sends them and marks them sent.
--
-- What fills the outbox:
--   * Tasks: one morning message per person at their morning time when tasks for them (or for either of
--     us) are due today or overdue.
--   * Calendar: a reminder per event occurrence, `reminder_minutes` before it starts (0, 15, 60 or 1440).
--     All-day events remind at the morning time, on the day (or the day before for 1440).
--   * Partner activity (off by default): the other person rated something, added to the watchlist, added
--     an expense or settled up. Held during quiet hours (until they end).
-- Reminders and the morning message ignore quiet hours: their time is chosen.
--
-- `run_notifications()` queues what is due and, when something is waiting, asks the `notify` function
-- to send it. pg_cron runs it every minute. The function URL and its shared secret are kept in
-- `private.settings` (set once by the owner; see docs/ARCHITECTURE.md → Notifications). The cron and
-- HTTP parts are skipped where pg_cron / pg_net are not available (e.g. the test database).

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  endpoint    text not null unique check (char_length(endpoint) between 12 and 2000 and endpoint like 'https://%'),
  p256dh      text not null check (char_length(p256dh) between 1 and 200),
  auth        text not null check (char_length(auth) between 1 and 100),
  device      text check (device is null or char_length(device) <= 100),
  created_at  timestamptz not null default now(),
  last_ok_at  timestamptz,
  fail_count  integer not null default 0
);

create index on public.push_subscriptions (user_id);

create table public.notification_prefs (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  tasks        boolean not null default true,
  events       boolean not null default true,
  activity     boolean not null default false,
  morning_time time not null default '08:30',
  quiet_start  time default '22:00', -- both null = no quiet hours
  quiet_end    time default '08:00',
  time_zone    text not null default 'UTC' check (char_length(time_zone) between 1 and 64),
  updated_at   timestamptz not null default now(),
  constraint notification_prefs_quiet_pair check ((quiet_start is null) = (quiet_end is null))
);

create trigger notification_prefs_touch before update on public.notification_prefs
  for each row execute function public.touch_updated_at();

-- The time zone must be one Postgres knows (an IANA name such as Europe/London).
create or replace function public.check_notification_prefs()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from pg_timezone_names where name = new.time_zone) then
    raise exception 'unknown time zone %', new.time_zone;
  end if;
  return new;
end;
$$;

create trigger notification_prefs_check before insert or update on public.notification_prefs
  for each row execute function public.check_notification_prefs();

alter table public.calendar_events
  add column reminder_minutes integer default 60
  check (reminder_minutes is null or reminder_minutes in (0, 15, 60, 1440));

comment on column public.calendar_events.reminder_minutes is
  'Minutes before the start to remind (0, 15, 60, 1440); null = no reminder. All-day events: 1440 = the morning before, otherwise the morning of.';

create table public.notification_outbox (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('tasks', 'event', 'activity', 'anniversary', 'test')),
  dedupe_key  text unique,
  title       text not null check (char_length(title) between 1 and 200),
  body        text not null default '' check (char_length(body) <= 500),
  url         text not null default '#/' check (char_length(url) <= 300),
  send_after  timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  claimed_at  timestamptz,
  attempts    integer not null default 0,
  sent_at     timestamptz,
  error       text
);

create index notification_outbox_pending on public.notification_outbox (send_after) where sent_at is null;

-- ---------------------------------------------------------------------------
-- Row Level Security: you see and change only your own subscriptions and preferences.
-- The outbox is internal (no access for signed-in users; the Edge Function uses the service role).
-- ---------------------------------------------------------------------------

alter table public.push_subscriptions  enable row level security;
alter table public.notification_prefs  enable row level security;
alter table public.notification_outbox enable row level security;

create policy "own push subscriptions" on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());
create policy "delete own push subscriptions" on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid());

create policy "read own notification prefs" on public.notification_prefs
  for select to authenticated using (user_id = auth.uid());
create policy "add own notification prefs" on public.notification_prefs
  for insert to authenticated with check (user_id = auth.uid());
create policy "update own notification prefs" on public.notification_prefs
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, delete on public.push_subscriptions to authenticated;
grant select, insert, update on public.notification_prefs to authenticated;
revoke all on public.push_subscriptions, public.notification_prefs, public.notification_outbox from anon;
revoke all on public.notification_outbox from authenticated;

grant select, insert, update, delete on public.push_subscriptions, public.notification_outbox to service_role;
grant select on public.notification_prefs to service_role;

-- Saves this device's subscription for me. A device has one endpoint; if someone else signed in on it
-- before, their subscription for it is replaced (so a shared browser never gets the other person's).
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_device text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, device)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, nullif(p_device, ''));
end;
$$;

revoke all on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Does an event have an occurrence starting on day `d`? Mirrors occurrencesBetween in src/lib/calendar.ts:
-- weeks step by 7 days; months and years keep the start day, clamped to shorter months.
create or replace function public.event_starts_on(e public.calendar_events, d date)
returns boolean
language plpgsql
immutable
as $$
declare
  months integer;
begin
  if d < e.starts_on or (e.repeat_until is not null and d > e.repeat_until) then
    return false;
  end if;
  if e.repeat_unit is null then
    return d = e.starts_on;
  elsif e.repeat_unit = 'week' then
    return (d - e.starts_on) % (7 * e.repeat_every) = 0;
  end if;
  months := (extract(year from d)::int - extract(year from e.starts_on)::int) * 12
            + extract(month from d)::int - extract(month from e.starts_on)::int;
  if e.repeat_unit = 'year' then
    if months % 12 <> 0 then return false; end if;
    return (months / 12) % e.repeat_every = 0 and (e.starts_on + make_interval(months => months))::date = d;
  end if;
  return months % e.repeat_every = 0 and (e.starts_on + make_interval(months => months))::date = d;
end;
$$;

-- When a notification for this person may be sent if it respects quiet hours.
create or replace function public.after_quiet_hours(p public.notification_prefs, at_time timestamptz)
returns timestamptz
language plpgsql
stable
as $$
declare
  local_ts timestamp := at_time at time zone p.time_zone;
  t time := local_ts::time;
  quiet boolean;
  end_day date := local_ts::date;
begin
  if p.quiet_start is null or p.quiet_start = p.quiet_end then
    return at_time;
  end if;
  if p.quiet_start < p.quiet_end then
    quiet := t >= p.quiet_start and t < p.quiet_end;           -- e.g. 13:00–15:00
  else
    quiet := t >= p.quiet_start or t < p.quiet_end;            -- e.g. 22:00–08:00, over midnight
    if t >= p.quiet_start then end_day := end_day + 1; end if;
  end if;
  if not quiet then
    return at_time;
  end if;
  return (end_day + p.quiet_end) at time zone p.time_zone;
end;
$$;

-- "$1,299" or "$1,299.50", like formatMoney in src/lib/money.ts.
create or replace function public.money_text(cents bigint) returns text language sql immutable as $$
  select '$' || case when cents % 100 = 0 then to_char(cents / 100, 'FM999,999,999,990')
                     else to_char(cents / 100.0, 'FM999,999,999,990.00') end
$$;

-- "18:30" style.
create or replace function public.hhmm(t time) returns text language sql immutable as $$ select to_char(t, 'HH24:MI') $$;

-- ---------------------------------------------------------------------------
-- Queueing: tasks (morning message) and calendar reminders. `now_ts` is a parameter so tests can move time.
-- ---------------------------------------------------------------------------

create or replace function public.queue_task_reminders(now_ts timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  p record;
  local_ts timestamp;
  today date;
  due_today integer;
  overdue integer;
  names text;
  title text;
  added integer := 0;
begin
  for p in
    select np.*, m.household_id from public.notification_prefs np
    join public.household_members m on m.user_id = np.user_id
    where np.tasks
  loop
    local_ts := now_ts at time zone p.time_zone;
    today := local_ts::date;
    -- Only in the two hours after the morning time (so a late change doesn't send yesterday's news at night).
    continue when local_ts::time < p.morning_time or local_ts::time >= p.morning_time + interval '2 hours';
    continue when exists (select 1 from public.notification_outbox o where o.dedupe_key = 'tasks:' || p.user_id || ':' || today);

    select count(*) filter (where t.due_on = today), count(*) filter (where t.due_on < today),
           string_agg(t.title, ', ' order by t.due_on, t.title)
      into due_today, overdue, names
      from public.tasks t
     where t.household_id = p.household_id and t.done_at is null and t.due_on <= today
       and (t.for_user is null or t.for_user = p.user_id);
    continue when due_today + overdue = 0;

    title := case
      when due_today = 0 then overdue || case when overdue = 1 then ' task is overdue' else ' tasks are overdue' end
      when due_today = 1 then '1 task due today'
      else due_today || ' tasks due today'
    end || case when due_today > 0 and overdue > 0 then ' · ' || overdue || ' overdue' else '' end;

    insert into public.notification_outbox (user_id, kind, dedupe_key, title, body, url)
    values (p.user_id, 'tasks', 'tasks:' || p.user_id || ':' || today, title, left(names, 500), '#/plans/tasks')
    on conflict (dedupe_key) do nothing;
    added := added + 1;
  end loop;
  return added;
end;
$$;

create or replace function public.queue_event_reminders(now_ts timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  p record;
  e public.calendar_events;
  today date;
  d date;
  fire_at timestamptz;
  when_text text;
  key text;
  added integer := 0;
begin
  for p in
    select np.*, m.household_id from public.notification_prefs np
    join public.household_members m on m.user_id = np.user_id
    where np.events
  loop
    today := (now_ts at time zone p.time_zone)::date;
    for e in
      select * from public.calendar_events ce
       where ce.household_id = p.household_id and ce.reminder_minutes is not null
         and (ce.for_user is null or ce.for_user = p.user_id)
         and ce.starts_on <= today + 2 and (ce.repeat_until is null or ce.repeat_until >= today - 1)
    loop
      -- A reminder can be up to a day before the start, so look at occurrences starting yesterday to in two days.
      for d in select generate_series(today - 1, today + 2, interval '1 day')::date loop
        continue when not public.event_starts_on(e, d);
        if e.start_time is null then
          fire_at := ((case when e.reminder_minutes = 1440 then d - 1 else d end) + p.morning_time) at time zone p.time_zone;
          when_text := case when e.reminder_minutes = 1440 then 'Tomorrow, all day' else 'Today, all day' end;
        else
          fire_at := ((d + e.start_time) at time zone p.time_zone) - make_interval(mins => e.reminder_minutes);
          when_text := case e.reminder_minutes
            when 0 then 'Starting now'
            when 15 then 'In 15 minutes, at ' || public.hhmm(e.start_time)
            when 60 then 'In an hour, at ' || public.hhmm(e.start_time)
            else 'Tomorrow at ' || public.hhmm(e.start_time)
          end;
        end if;
        -- Due in the last 15 minutes (so a missed minute still sends, but an old one never does).
        continue when fire_at > now_ts or fire_at <= now_ts - interval '15 minutes';
        key := 'event:' || e.id || ':' || d || ':' || p.user_id;
        insert into public.notification_outbox (user_id, kind, dedupe_key, title, body, url)
        values (p.user_id, 'event', key, e.title,
                when_text || coalesce(' · ' || e.location, ''), '#/plans/calendar?e=' || e.id)
        on conflict (dedupe_key) do nothing;
        if found then added := added + 1; end if;
      end loop;
    end loop;
  end loop;
  return added;
end;
$$;

-- ---------------------------------------------------------------------------
-- Partner activity: queued by triggers when the other person does something.
-- ---------------------------------------------------------------------------

create or replace function public.queue_activity(hid uuid, actor uuid, title text, body text, url text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.notification_prefs;
  actor_name text;
begin
  if actor is null then
    return;
  end if;
  select display_name into actor_name from public.household_members where household_id = hid and user_id = actor;
  for p in
    select np.* from public.notification_prefs np
    join public.household_members m on m.user_id = np.user_id and m.household_id = hid
    where np.activity and np.user_id <> actor
  loop
    insert into public.notification_outbox (user_id, kind, title, body, url, send_after)
    values (p.user_id, 'activity', left(coalesce(actor_name, 'Your partner') || ' ' || title, 200), left(coalesce(body, ''), 500),
            url, public.after_quiet_hours(p, now()));
  end loop;
end;
$$;

create or replace function public.activity_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  t text;
  kind text;
  tmdb integer;
begin
  if me is null then
    return new;
  end if;
  if tg_table_name = 'movie_ratings' then
    if tg_op = 'UPDATE' and old.tier = new.tier then return new; end if;
    select title, media_type, tmdb_id into t, kind, tmdb from public.movies where id = new.movie_id;
    perform public.queue_activity(new.household_id, me, 'rated ' || t || ': ' || new.tier, null,
      '#/' || case when kind = 'tv' then 'series' else 'movies' end || '/watched?m=' || tmdb);
  elsif tg_table_name = 'food_ratings' then
    if tg_op = 'UPDATE' and old.tier = new.tier then return new; end if;
    select name into t from public.food_places where id = new.place_id;
    perform public.queue_activity(new.household_id, me, 'rated ' || t || ': ' || new.tier, null, '#/explore/food/visited');
  elsif tg_table_name = 'date_ratings' then
    if tg_op = 'UPDATE' and old.tier = new.tier then return new; end if;
    select title into t from public.date_ideas where id = new.idea_id;
    perform public.queue_activity(new.household_id, me, 'rated the date "' || t || '": ' || new.tier, null, '#/explore/dates/done');
  elsif tg_table_name = 'watchlist_entries' then
    select title, media_type, tmdb_id into t, kind, tmdb from public.movies where id = new.movie_id;
    perform public.queue_activity(new.household_id, me, 'added ' || t || ' to the watchlist', null,
      '#/' || case when kind = 'tv' then 'series' else 'movies' end || '/watchlist?m=' || tmdb);
  elsif tg_table_name = 'expenses' then
    perform public.queue_activity(new.household_id, me, 'added an expense: ' || new.description,
      public.money_text(new.amount_cents), '#/household/expenses');
  elsif tg_table_name = 'settlements' then
    perform public.queue_activity(new.household_id, me, 'settled up',
      public.money_text(new.amount_cents), '#/household/expenses');
  end if;
  return new;
end;
$$;

create trigger movie_ratings_activity after insert or update of tier on public.movie_ratings
  for each row execute function public.activity_trigger();
create trigger food_ratings_activity after insert or update of tier on public.food_ratings
  for each row execute function public.activity_trigger();
create trigger date_ratings_activity after insert or update of tier on public.date_ratings
  for each row execute function public.activity_trigger();
create trigger watchlist_entries_activity after insert on public.watchlist_entries
  for each row execute function public.activity_trigger();
create trigger expenses_activity after insert on public.expenses
  for each row execute function public.activity_trigger();
create trigger settlements_activity after insert on public.settlements
  for each row execute function public.activity_trigger();

-- "Send a test" in Settings: a notification to my own devices, now.
create or replace function public.send_test_notification()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  insert into public.notification_outbox (user_id, kind, title, body, url)
  values (auth.uid(), 'test', 'Notifications are on', 'This is how Our Space will reach you.', '#/settings');
  perform public.kick_notify();
end;
$$;

revoke all on function public.send_test_notification() from public, anon;
grant execute on function public.send_test_notification() to authenticated;

-- Internal functions: not callable by signed-in users or the public.
revoke all on function public.queue_task_reminders(timestamptz) from public, anon, authenticated;
revoke all on function public.queue_event_reminders(timestamptz) from public, anon, authenticated;
revoke all on function public.queue_activity(uuid, uuid, text, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Sending: the Edge Function claims a batch, sends, then marks each one.
-- ---------------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public;

-- notify_url: https://<project>.supabase.co/functions/v1/notify   notify_secret: the function's NOTIFY_SECRET
create table if not exists private.settings (
  key   text primary key,
  value text not null
);
revoke all on private.settings from public;

-- Asks the `notify` function to send what's waiting. Does nothing without pg_net or the settings.
create or replace function public.kick_notify()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  fn_url text;
  secret text;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_net') then
    return;
  end if;
  select value into fn_url from private.settings where key = 'notify_url';
  select value into secret from private.settings where key = 'notify_secret';
  if fn_url is null or secret is null then
    return;
  end if;
  execute 'select net.http_post(url := $1, body := ''{}''::jsonb, headers := $2, timeout_milliseconds := 10000)'
    using fn_url, jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret);
end;
$$;

revoke all on function public.kick_notify() from public, anon, authenticated;

-- Run every minute by pg_cron.
create or replace function public.run_notifications(now_ts timestamptz default now())
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.queue_task_reminders(now_ts);
  perform public.queue_event_reminders(now_ts);
  if exists (
    select 1 from public.notification_outbox
     where sent_at is null and send_after <= now_ts and attempts < 5
       and (claimed_at is null or claimed_at < now_ts - interval '2 minutes')
  ) then
    perform public.kick_notify();
  end if;
  -- Keep a month of history (it's also the dedupe memory for reminders).
  delete from public.notification_outbox where created_at < now_ts - interval '30 days';
end;
$$;

revoke all on function public.run_notifications(timestamptz) from public, anon, authenticated;

-- Claims up to `max_rows` notifications that are due (service role only).
create or replace function public.claim_notifications(max_rows integer default 50)
returns setof public.notification_outbox
language sql
security definer
set search_path = public
as $$
  update public.notification_outbox o
     set claimed_at = now(), attempts = o.attempts + 1
   where o.id in (
     select id from public.notification_outbox
      where sent_at is null and send_after <= now() and attempts < 5
        and (claimed_at is null or claimed_at < now() - interval '2 minutes')
      order by id
      limit max_rows
      for update skip locked)
  returning o.*;
$$;

revoke all on function public.claim_notifications(integer) from public, anon, authenticated;
grant execute on function public.claim_notifications(integer) to service_role;

-- ---------------------------------------------------------------------------
-- Schedule (hosted / self-hosted Supabase). Skipped where the extensions aren't available.
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('our-space-notifications', '* * * * *', 'select public.run_notifications()');
  end if;
end;
$$;
