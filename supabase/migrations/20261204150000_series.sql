-- Series share the movie tables: a "movie" row is any watchable title, and media_type says which kind.
-- Watchlist, watched records (for a series: when you finished it) and ratings work unchanged.

alter table public.movies
  add column media_type    text not null default 'movie' check (media_type in ('movie', 'tv')),
  add column season_count  integer check (season_count is null or season_count >= 0),
  add column episode_count integer check (episode_count is null or episode_count >= 0),
  add column last_air_year integer,
  add column show_status   text;   -- TMDB's status for a series, e.g. 'Ended', 'Returning Series', 'Canceled'

-- TMDB movie and TV ids are separate number spaces, so uniqueness must include the kind.
alter table public.movies drop constraint movies_household_id_tmdb_id_key;
alter table public.movies add constraint movies_household_media_tmdb_key unique (household_id, media_type, tmdb_id);
