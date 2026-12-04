-- Tiny function pinged on a schedule (.github/workflows/keepalive.yml) so a free-plan
-- Supabase project isn't paused for inactivity. Reads no data; safe to expose.
-- Not needed when self-hosting; harmless to keep.

create or replace function public.keepalive()
returns text
language sql
stable
set search_path = public
as $$
  select 'ok'::text;
$$;

revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;
