-- Budgets: a monthly budget per Expenses category (plus an overall total), and longer-term savings goals.
--
-- Amounts are whole cents (bigint).
--
-- A budget row says "from this month on, this category's budget is X". It repeats every month until a
-- later row for the same category replaces it, so past months keep the budget they had. A row with no
-- amount clears the budget from that month on. `category` is one of the Expenses categories, or
-- 'total' for the overall monthly budget. Spending itself is never stored here: it's added up from
-- `expenses` in the app.
--
-- A savings goal has a target, an optional target date and an optional amount already saved when it was
-- set up. Goal entries are money put in (positive) or taken out (negative), each with who did it.

create table public.budgets (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  category     text not null
               check (category in ('total', 'groceries', 'eating_out', 'home', 'transport', 'travel', 'fun', 'gifts', 'health', 'other')),
  starts_on    date not null check (extract(day from starts_on) = 1),
  amount_cents bigint check (amount_cents is null or amount_cents between 1 and 100000000000),
  added_by     uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint budgets_one_per_month unique (household_id, category, starts_on)
);

create table public.savings_goals (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 100),
  target_cents bigint not null check (target_cents between 1 and 100000000000),
  target_date  date,
  start_cents  bigint not null default 0 check (start_cents between 0 and 100000000000),
  color        text not null default 'sun' check (color in ('sun', 'mint', 'sky', 'rose', 'lilac', 'peach')),
  note         text check (note is null or char_length(note) <= 500),
  archived     boolean not null default false,
  added_by     uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.goal_entries (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  goal_id      uuid not null references public.savings_goals(id) on delete cascade,
  amount_cents bigint not null check (amount_cents <> 0 and amount_cents between -100000000000 and 100000000000),
  person       uuid not null references auth.users(id) on delete cascade,
  added_on     date not null,
  note         text check (note is null or char_length(note) <= 200),
  added_by     uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);

create index on public.budgets (household_id, starts_on);
create index on public.savings_goals (household_id);
create index on public.goal_entries (goal_id, added_on desc);
create index on public.goal_entries (household_id);

create trigger budgets_touch before update on public.budgets
  for each row execute function public.touch_updated_at();
create trigger savings_goals_touch before update on public.savings_goals
  for each row execute function public.touch_updated_at();

-- An entry belongs to a goal of the same household, and the person is a member.
create or replace function public.check_goal_entry()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.savings_goals g where g.id = new.goal_id and g.household_id = new.household_id) then
    raise exception 'the goal is not in this household';
  end if;
  if not exists (select 1 from public.household_members m where m.household_id = new.household_id and m.user_id = new.person) then
    raise exception 'that person is not in this household';
  end if;
  return new;
end;
$$;

create trigger goal_entries_check before insert or update on public.goal_entries
  for each row execute function public.check_goal_entry();

-- ---------------------------------------------------------------------------
-- Row Level Security: both members can add, edit and delete everything.
-- ---------------------------------------------------------------------------

alter table public.budgets       enable row level security;
alter table public.savings_goals enable row level security;
alter table public.goal_entries  enable row level security;

create policy "members read budgets" on public.budgets
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add budgets" on public.budgets
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members update budgets" on public.budgets
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete budgets" on public.budgets
  for delete to authenticated using (public.is_household_member(household_id));

create policy "members read savings goals" on public.savings_goals
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add savings goals" on public.savings_goals
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members update savings goals" on public.savings_goals
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete savings goals" on public.savings_goals
  for delete to authenticated using (public.is_household_member(household_id));

create policy "members read goal entries" on public.goal_entries
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add goal entries" on public.goal_entries
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members update goal entries" on public.goal_entries
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete goal entries" on public.goal_entries
  for delete to authenticated using (public.is_household_member(household_id));

grant select, insert, update, delete on public.budgets, public.savings_goals, public.goal_entries to authenticated;
revoke all on public.budgets, public.savings_goals, public.goal_entries from anon;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.budgets, public.savings_goals, public.goal_entries;
  end if;
end;
$$;
