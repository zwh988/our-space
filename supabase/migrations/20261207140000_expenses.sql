-- Expenses: shared spending, who paid, how it's split, and settling up.
--
-- Amounts are whole cents (bigint). Each expense stores the other person's share (`other_share_cents`):
-- what the person who didn't pay owes the one who did. The balance between the two of you is the sum of
-- those shares, in each direction, adjusted by settlements. `split` records how the share was chosen:
--   equal  — half each (an odd cent goes either way)
--   custom — any share from 0 to the whole amount
--   other  — bought for the other person: they owe it all
--   none   — not shared: nobody owes anything
-- A receipt photo lives in the private Storage bucket `receipt-photos`, under
--   <household_id>/<uploader's user_id>/<file>

create table public.expenses (
  id                uuid primary key default gen_random_uuid(),
  household_id      uuid not null references public.households(id) on delete cascade,
  description       text not null check (char_length(description) between 1 and 200),
  amount_cents      bigint not null check (amount_cents between 1 and 100000000000),
  spent_on          date not null,
  paid_by           uuid not null references auth.users(id) on delete cascade,
  category          text not null default 'other'
                    check (category in ('groceries', 'eating_out', 'home', 'transport', 'travel', 'fun', 'gifts', 'health', 'other')),
  split             text not null default 'equal' check (split in ('equal', 'custom', 'other', 'none')),
  other_share_cents bigint not null check (other_share_cents >= 0),
  notes             text check (notes is null or char_length(notes) <= 2000),
  receipt           text check (receipt is null or char_length(receipt) <= 300),
  added_by          uuid references auth.users(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint expenses_share_within_amount check (other_share_cents <= amount_cents),
  constraint expenses_share_matches_split check (
    (split = 'equal' and other_share_cents in (amount_cents / 2, amount_cents - amount_cents / 2))
    or (split = 'other' and other_share_cents = amount_cents)
    or (split = 'none' and other_share_cents = 0)
    or split = 'custom'
  )
);

-- A payment from one of you to the other that evens things out.
create table public.settlements (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  amount_cents bigint not null check (amount_cents between 1 and 100000000000),
  paid_by      uuid not null references auth.users(id) on delete cascade,
  paid_to      uuid not null references auth.users(id) on delete cascade,
  settled_on   date not null,
  note         text check (note is null or char_length(note) <= 200),
  added_by     uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint settlements_two_people check (paid_by <> paid_to)
);

create index on public.expenses (household_id, spent_on desc);
create index on public.settlements (household_id, settled_on desc);

create trigger expenses_touch before update on public.expenses
  for each row execute function public.touch_updated_at();

-- The people involved must be in the household, and a receipt must be in the household's folder.
create or replace function public.check_expense_people()
returns trigger language plpgsql as $$
begin
  if tg_table_name = 'expenses' then
    if not exists (select 1 from public.household_members m where m.household_id = new.household_id and m.user_id = new.paid_by) then
      raise exception 'the person who paid is not in this household';
    end if;
    if new.receipt is not null and (left(new.receipt, 37) <> new.household_id::text || '/' or new.receipt like '%..%') then
      raise exception 'receipt path must be in this household''s folder';
    end if;
  else
    if not exists (select 1 from public.household_members m where m.household_id = new.household_id and m.user_id = new.paid_by)
       or not exists (select 1 from public.household_members m where m.household_id = new.household_id and m.user_id = new.paid_to) then
      raise exception 'both people must be in this household';
    end if;
  end if;
  return new;
end;
$$;

create trigger expenses_people before insert or update on public.expenses
  for each row execute function public.check_expense_people();
create trigger settlements_people before insert or update on public.settlements
  for each row execute function public.check_expense_people();

-- ---------------------------------------------------------------------------
-- Row Level Security: both members can add, edit and delete everything.
-- ---------------------------------------------------------------------------

alter table public.expenses    enable row level security;
alter table public.settlements enable row level security;

create policy "members read expenses" on public.expenses
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add expenses" on public.expenses
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members update expenses" on public.expenses
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete expenses" on public.expenses
  for delete to authenticated using (public.is_household_member(household_id));

create policy "members read settlements" on public.settlements
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add settlements" on public.settlements
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members update settlements" on public.settlements
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete settlements" on public.settlements
  for delete to authenticated using (public.is_household_member(household_id));

grant select, insert, update, delete on public.expenses, public.settlements to authenticated;
revoke all on public.expenses, public.settlements from anon;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.expenses, public.settlements;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage: private bucket for receipt photos (same rules as the other photo buckets)
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('receipt-photos', 'receipt-photos', false, 5242880, array['image/jpeg', 'image/webp', 'image/png'])
    on conflict (id) do nothing;

    execute $p$
      create policy "members read receipt photos" on storage.objects
        for select to authenticated
        using (bucket_id = 'receipt-photos' and public.is_household_folder(name))
    $p$;
    execute $p$
      create policy "members upload own receipt photos" on storage.objects
        for insert to authenticated
        with check (bucket_id = 'receipt-photos' and public.is_household_folder(name)
                    and split_part(name, '/', 2) = auth.uid()::text)
    $p$;
    execute $p$
      create policy "members delete receipt photos" on storage.objects
        for delete to authenticated
        using (bucket_id = 'receipt-photos' and public.is_household_folder(name))
    $p$;
  end if;
end;
$$;
