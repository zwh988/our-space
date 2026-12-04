-- Allow logging a past viewing without knowing the exact date.
-- A null watched_on means "watched, date not remembered".
alter table public.watched_records alter column watched_on drop not null;
