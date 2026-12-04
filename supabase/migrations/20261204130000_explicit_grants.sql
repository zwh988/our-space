-- Explicit table privileges, so access never depends on the project's
-- "auto-expose new tables" setting (or on a self-hosted instance's defaults).
-- Row Level Security still decides which rows each signed-in person can touch.

grant select, insert, update, delete on
  public.households,
  public.household_members,
  public.movies,
  public.watchlist_entries,
  public.watched_records,
  public.movie_ratings
to authenticated;

-- Signed-out visitors get nothing.
revoke all on
  public.households,
  public.household_members,
  public.movies,
  public.watchlist_entries,
  public.watched_records,
  public.movie_ratings
from anon;
