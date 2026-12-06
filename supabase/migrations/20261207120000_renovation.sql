-- Renovation: rooms, the items each room needs, and the options (products) shortlisted for each item.
--
-- Amounts are whole cents (bigint), never floats.
-- An item can have one chosen option, and is "bought" once the amount paid is recorded.
-- Each person can note what they need (must-haves) and would like (nice-to-haves) for an item.
-- An option's photo lives in the private Storage bucket `renovation-photos`, under
--   <household_id>/<uploader's user_id>/<file>
-- with the same rules as the rating-photo buckets.

create table public.renovation_rooms (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 80),
  budget_cents bigint check (budget_cents is null or budget_cents between 0 and 100000000000),
  position     integer not null default 0,
  added_by     uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Room names are unique per household (case-insensitive), so an import can match rooms by name.
create unique index renovation_rooms_name on public.renovation_rooms (household_id, lower(name));

create table public.renovation_items (
  id                uuid primary key default gen_random_uuid(),
  household_id      uuid not null references public.households(id) on delete cascade,
  room_id           uuid not null references public.renovation_rooms(id) on delete cascade,
  name              text not null check (char_length(name) between 1 and 120),
  budget_cents      bigint check (budget_cents is null or budget_cents between 0 and 100000000000),
  notes             text check (notes is null or char_length(notes) <= 2000),
  chosen_product_id uuid,
  paid_cents        bigint check (paid_cents is null or paid_cents between 0 and 100000000000),
  bought_on         date,
  added_by          uuid references auth.users(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint renovation_bought_date_needs_paid check (bought_on is null or paid_cents is not null)
);

create table public.renovation_products (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  item_id      uuid not null references public.renovation_items(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 200),
  price_cents  bigint check (price_cents is null or price_cents between 0 and 100000000000),
  link         text check (link is null or (char_length(link) <= 1000 and link ~* '^https?://')),
  dimensions   text check (dimensions is null or char_length(dimensions) <= 100),
  notes        text check (notes is null or char_length(notes) <= 2000),
  photo        text check (photo is null or char_length(photo) <= 300),
  added_by     uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

alter table public.renovation_items
  add constraint renovation_items_chosen_fk foreign key (chosen_product_id)
  references public.renovation_products(id) on delete set null;

create table public.renovation_wants (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  item_id      uuid not null references public.renovation_items(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  must_have    text check (must_have is null or char_length(must_have) <= 2000),
  nice_to_have text check (nice_to_have is null or char_length(nice_to_have) <= 2000),
  updated_at   timestamptz not null default now(),
  unique (item_id, user_id)
);

create index on public.renovation_rooms (household_id);
create index on public.renovation_items (household_id);
create index on public.renovation_items (room_id);
create index on public.renovation_products (household_id);
create index on public.renovation_products (item_id);
create index on public.renovation_wants (household_id);

create trigger renovation_rooms_touch before update on public.renovation_rooms
  for each row execute function public.touch_updated_at();
create trigger renovation_items_touch before update on public.renovation_items
  for each row execute function public.touch_updated_at();
create trigger renovation_products_touch before update on public.renovation_products
  for each row execute function public.touch_updated_at();
create trigger renovation_wants_touch before update on public.renovation_wants
  for each row execute function public.touch_updated_at();

-- Links must stay inside one household: an item's room, an option's item, a want's item and person,
-- and an item's chosen option must be one of its own options.
create or replace function public.check_renovation_links()
returns trigger language plpgsql as $$
begin
  if tg_table_name = 'renovation_items' then
    if not exists (select 1 from public.renovation_rooms r where r.id = new.room_id and r.household_id = new.household_id) then
      raise exception 'room does not belong to this household';
    end if;
    if new.chosen_product_id is not null and not exists (
      select 1 from public.renovation_products p where p.id = new.chosen_product_id and p.item_id = new.id
    ) then
      raise exception 'the chosen option must be one of this item''s options';
    end if;
  elsif tg_table_name = 'renovation_products' then
    if not exists (select 1 from public.renovation_items i where i.id = new.item_id and i.household_id = new.household_id) then
      raise exception 'item does not belong to this household';
    end if;
    if new.photo is not null and (left(new.photo, 37) <> new.household_id::text || '/' or new.photo like '%..%') then
      raise exception 'photo path must be in this household''s folder';
    end if;
  elsif tg_table_name = 'renovation_wants' then
    if not exists (select 1 from public.renovation_items i where i.id = new.item_id and i.household_id = new.household_id) then
      raise exception 'item does not belong to this household';
    end if;
    if not exists (select 1 from public.household_members m where m.household_id = new.household_id and m.user_id = new.user_id) then
      raise exception 'that person is not in this household';
    end if;
  end if;
  return new;
end;
$$;

create trigger renovation_items_links before insert or update on public.renovation_items
  for each row execute function public.check_renovation_links();
create trigger renovation_products_links before insert or update on public.renovation_products
  for each row execute function public.check_renovation_links();
create trigger renovation_wants_links before insert or update on public.renovation_wants
  for each row execute function public.check_renovation_links();

-- ---------------------------------------------------------------------------
-- Row Level Security: both members can add, edit and delete everything.
-- Wants may be written for either member (an import fills both people's notes); the app lets you edit only your own.
-- ---------------------------------------------------------------------------

alter table public.renovation_rooms    enable row level security;
alter table public.renovation_items    enable row level security;
alter table public.renovation_products enable row level security;
alter table public.renovation_wants    enable row level security;

create policy "members read rooms" on public.renovation_rooms
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add rooms" on public.renovation_rooms
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members update rooms" on public.renovation_rooms
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete rooms" on public.renovation_rooms
  for delete to authenticated using (public.is_household_member(household_id));

create policy "members read items" on public.renovation_items
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add items" on public.renovation_items
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members update items" on public.renovation_items
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete items" on public.renovation_items
  for delete to authenticated using (public.is_household_member(household_id));

create policy "members read products" on public.renovation_products
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add products" on public.renovation_products
  for insert to authenticated with check (public.is_household_member(household_id) and added_by = auth.uid());
create policy "members update products" on public.renovation_products
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete products" on public.renovation_products
  for delete to authenticated using (public.is_household_member(household_id));

create policy "members read wants" on public.renovation_wants
  for select to authenticated using (public.is_household_member(household_id));
create policy "members add wants" on public.renovation_wants
  for insert to authenticated with check (public.is_household_member(household_id));
create policy "members update wants" on public.renovation_wants
  for update to authenticated using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));
create policy "members delete wants" on public.renovation_wants
  for delete to authenticated using (public.is_household_member(household_id));

grant select, insert, update, delete on public.renovation_rooms, public.renovation_items, public.renovation_products, public.renovation_wants to authenticated;
revoke all on public.renovation_rooms, public.renovation_items, public.renovation_products, public.renovation_wants from anon;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.renovation_rooms, public.renovation_items, public.renovation_products, public.renovation_wants;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage: private bucket for option photos (same rules as food-photos)
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('renovation-photos', 'renovation-photos', false, 5242880, array['image/jpeg', 'image/webp', 'image/png'])
    on conflict (id) do nothing;

    execute $p$
      create policy "members read renovation photos" on storage.objects
        for select to authenticated
        using (bucket_id = 'renovation-photos' and public.is_household_folder(name))
    $p$;
    execute $p$
      create policy "members upload own renovation photos" on storage.objects
        for insert to authenticated
        with check (bucket_id = 'renovation-photos' and public.is_household_folder(name)
                    and split_part(name, '/', 2) = auth.uid()::text)
    $p$;
    execute $p$
      create policy "members delete renovation photos" on storage.objects
        for delete to authenticated
        using (bucket_id = 'renovation-photos' and public.is_household_folder(name))
    $p$;
  end if;
end;
$$;
