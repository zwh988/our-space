-- Tasks: shared to-dos and household reminders.
--
-- A task has an optional due date, is for either of us (for_user null) or one person, and can repeat
-- every N days / weeks / months / years.
--   * A one-off task is done when done_at is set; reopening clears it.
--   * A repeating task never becomes done: ticking it records a completion and moves due_on to the next
--     date after today (missed dates are skipped). Monthly and yearly repeats keep the day of
--     repeat_anchor (the due date as last set by a person), so 31 Jan → 28 Feb → 31 Mar.
-- Every tick is kept in task_completions (with the due date it fulfilled), which is what undo uses.
-- Ticking and undoing go through two RPCs so the two of us ticking at once can't move a date twice.

create table public.tasks (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 200),
  notes         text check (notes is null or char_length(notes) <= 2000),
  due_on        date,
  for_user      uuid references auth.users(id) on delete set null, -- null = either of us
  repeat_unit   text check (repeat_unit is null or repeat_unit in ('day', 'week', 'month', 'year')),
  repeat_every  integer not null default 1 check (repeat_every between 1 and 365),
  repeat_anchor date,
  done_at       timestamptz,
  done_by       uuid references auth.users(id) on delete set null,
  added_by      uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint tasks_repeat_needs_due check (repeat_unit is null or due_on is not null),
  constraint tasks_repeat_never_done check (repeat_unit is null or done_at is null),
  constraint tasks_done_by_needs_done check (done_at is not null or done_by is null)
);

create table public.task_completions (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  task_id      uuid not null references public.tasks(id) on delete cascade,
  done_by      uuid references auth.users(id) on delete set null,
  done_at      timestamptz not null default now(),
  due_on       date -- the due date this tick fulfilled; undo puts it back
);

create index on public.tasks (household_id);
create index on public.task_completions (task_id, done_at desc);
create index on public.task_completions (household_id);

create trigger tasks_touch before update on public.tasks
  for each row execute function public.touch_updated_at();

-- Who a task is for must be a member of its household; who ticked it must be you.
create or replace function public.check_task_people()
returns trigger language plpgsql as $$
begin
  if new.for_user is not null and not exists (
    select 1 from public.household_members m where m.household_id = new.household_id and m.user_id = new.for_user
  ) then
    raise exception 'that person is not in this household';
  end if;
  -- You can only record a tick as yourself (auth.uid() is null for admin restores, which are trusted).
  if new.done_by is not null and auth.uid() is not null and new.done_by <> auth.uid() then
    if tg_op = 'INSERT' then
      raise exception 'a task can only be ticked off as yourself';
    elsif new.done_by is distinct from old.done_by then
      raise exception 'a task can only be ticked off as yourself';
    end if;
  end if;
  return new;
end;
$$;

create trigger tasks_people before insert or update on public.tasks
  for each row execute function public.check_task_people();

-- A completion must belong to its task's household.
create or replace function public.check_task_household()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.tasks t where t.id = new.task_id and t.household_id = new.household_id) then
    raise exception 'task does not belong to this household';
  end if;
  return new;
end;
$$;

create trigger task_completions_household before insert or update on public.task_completions
  for each row execute function public.check_task_household();

-- ---------------------------------------------------------------------------
-- Next due date (mirrored in src/lib/tasks.ts; both are tested on the same cases)
-- ---------------------------------------------------------------------------

-- The first repeat date after both `due` and `today`. Days and weeks step from `due`;
-- months and years step from `anchor` (or `due`), clamped to the end of shorter months.
create or replace function public.task_next_due(due date, anchor date, unit text, every integer, today date)
returns date language plpgsql immutable as $$
declare
  step  integer;
  base  date := coalesce(anchor, due);
  k     integer := 0;
  nxt   date;
begin
  if unit in ('day', 'week') then
    step := every * (case unit when 'day' then 1 else 7 end);
    return due + step * greatest(1, floor((today - due)::numeric / step)::integer + 1);
  end if;
  step := every * (case unit when 'month' then 1 else 12 end);
  loop
    k := k + 1;
    nxt := (base + make_interval(months => k * step))::date;
    exit when (nxt > due and nxt > today) or k > 100000;
  end loop;
  return nxt;
end;
$$;

-- Tick a task. `expected_due` is the due date the person saw: if it no longer matches (the partner
-- ticked it first or changed it), nothing happens and false is returned. A done one-off returns false too.
create or replace function public.complete_task(p_task uuid, p_expected_due date, p_today date)
returns boolean language plpgsql security invoker set search_path = public as $$
declare
  t public.tasks;
begin
  select * into t from public.tasks where id = p_task for update;
  if not found then
    raise exception 'task not found';
  end if;
  if t.done_at is not null or t.due_on is distinct from p_expected_due then
    return false;
  end if;
  insert into public.task_completions (household_id, task_id, done_by, due_on)
  values (t.household_id, t.id, auth.uid(), t.due_on);
  if t.repeat_unit is null then
    update public.tasks set done_at = now(), done_by = auth.uid() where id = t.id;
  else
    update public.tasks
      set due_on = public.task_next_due(t.due_on, t.repeat_anchor, t.repeat_unit, t.repeat_every, p_today)
      where id = t.id;
  end if;
  return true;
end;
$$;

-- Undo the latest tick: reopens a one-off task, or puts a repeating task's due date back.
-- Returns false when it isn't the latest tick any more.
create or replace function public.undo_task_completion(p_completion uuid)
returns boolean language plpgsql security invoker set search_path = public as $$
declare
  c public.task_completions;
  t public.tasks;
begin
  select * into c from public.task_completions where id = p_completion;
  if not found then
    return false;
  end if;
  select * into t from public.tasks where id = c.task_id for update;
  if exists (
    select 1 from public.task_completions x
    where x.task_id = c.task_id and x.id <> c.id and (x.done_at, x.id) > (c.done_at, c.id)
  ) then
    return false;
  end if;
  delete from public.task_completions where id = c.id;
  if t.repeat_unit is null then
    update public.tasks set done_at = null, done_by = null where id = t.id;
  else
    update public.tasks set due_on = c.due_on where id = t.id and c.due_on is not null;
  end if;
  return true;
end;
$$;

revoke all on function public.complete_task(uuid, date, date) from public, anon;
revoke all on function public.undo_task_completion(uuid) from public, anon;
revoke all on function public.task_next_due(date, date, text, integer, date) from public, anon;
grant execute on function public.complete_task(uuid, date, date) to authenticated;
grant execute on function public.undo_task_completion(uuid) to authenticated;
grant execute on function public.task_next_due(date, date, text, integer, date) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security: both members read and edit every task of their household
-- ---------------------------------------------------------------------------

alter table public.tasks            enable row level security;
alter table public.task_completions enable row level security;

create policy "members read tasks" on public.tasks
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add tasks" on public.tasks
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members update tasks" on public.tasks
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete tasks" on public.tasks
  for delete to authenticated using (public.is_household_member(household_id));

create policy "members read task completions" on public.task_completions
  for select to authenticated using (public.is_household_member(household_id));
create policy "members tick tasks as themselves" on public.task_completions
  for insert to authenticated with check (public.is_household_member(household_id) and done_by = auth.uid());
create policy "members remove task completions" on public.task_completions
  for delete to authenticated using (public.is_household_member(household_id));

grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, delete on public.task_completions to authenticated;
revoke all on public.tasks, public.task_completions from anon;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.tasks, public.task_completions;
  end if;
end;
$$;
