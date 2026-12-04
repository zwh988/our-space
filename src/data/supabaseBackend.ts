import type { SupabaseClient } from '@supabase/supabase-js'
import { SUPABASE_ANON_KEY } from '../lib/config'
import { getSupabase } from '../lib/supabase'
import { loginToEmail } from '../lib/login'
import type { CalendarEvent, CalendarEventInput, Collection, DateCompletion, DateData, DateIdea, DateIdeaInput, DateRating, FoodData, FoodPlace, FoodPlaceInput, FoodRating, FoodVisit, Membership, Movie, MovieMeta, Rating, SessionUser, Task, TaskCompletion, TaskData, TaskInput, WatchedRecord, WatchlistEntry } from '../lib/types'
import type { Backend } from './backend'

/* eslint-disable @typescript-eslint/no-explicit-any -- database rows are mapped by hand into the typed domain objects below */

function rowToMovie(r: any): Movie {
  return {
    id: r.id,
    kind: r.media_type === 'tv' ? 'tv' : 'movie',
    tmdbId: r.tmdb_id,
    title: r.title,
    originalTitle: r.original_title,
    releaseDate: r.release_date,
    releaseYear: r.release_year,
    overview: r.overview,
    tagline: r.tagline,
    posterPath: r.poster_path,
    backdropPath: r.backdrop_path,
    genres: r.genres ?? [],
    runtime: r.runtime,
    originalLanguage: r.original_language,
    tmdbRating: r.tmdb_rating === null ? null : Number(r.tmdb_rating),
    seasonCount: r.season_count,
    episodeCount: r.episode_count,
    lastAirYear: r.last_air_year,
    showStatus: r.show_status,
    createdAt: r.created_at,
  }
}

function metaToRow(m: MovieMeta) {
  return {
    media_type: m.kind,
    tmdb_id: m.tmdbId,
    title: m.title,
    original_title: m.originalTitle ?? null,
    release_date: m.releaseDate || null,
    release_year: m.releaseYear ?? null,
    overview: m.overview ?? null,
    tagline: m.tagline ?? null,
    poster_path: m.posterPath ?? null,
    backdrop_path: m.backdropPath ?? null,
    genres: m.genres ?? [],
    runtime: m.runtime ?? null,
    original_language: m.originalLanguage ?? null,
    tmdb_rating: m.tmdbRating ?? null,
    season_count: m.seasonCount ?? null,
    episode_count: m.episodeCount ?? null,
    last_air_year: m.lastAirYear ?? null,
    show_status: m.showStatus ?? null,
  }
}

function placeToRow(p: FoodPlaceInput) {
  return {
    google_place_id: p.googlePlaceId || null,
    name: p.name,
    cuisine: p.cuisine || null,
    area: p.area || null,
    price_level: p.priceLevel ?? null,
    notes: p.notes || null,
  }
}

function ideaToRow(i: DateIdeaInput) {
  return {
    title: i.title,
    notes: i.notes || null,
    category: i.category || null,
    cost_level: i.costLevel ?? null,
    duration: i.duration ?? null,
    link: i.link || null,
    food_place_id: i.foodPlaceId || null,
  }
}

function taskToRow(t: TaskInput) {
  return {
    title: t.title,
    notes: t.notes || null,
    due_on: t.dueOn || null,
    for_user: t.forUser || null,
    repeat_unit: t.dueOn ? t.repeatUnit : null,
    repeat_every: t.repeatEvery,
  }
}

function eventToRow(e: CalendarEventInput) {
  return {
    title: e.title,
    notes: e.notes || null,
    location: e.location || null,
    starts_on: e.startsOn,
    ends_on: e.endsOn && e.endsOn !== e.startsOn ? e.endsOn : null,
    start_time: e.startTime || null,
    end_time: e.startTime ? e.endTime || null : null,
    category: e.category,
    for_user: e.forUser || null,
    repeat_unit: e.repeatUnit,
    repeat_every: e.repeatEvery,
    repeat_until: e.repeatUnit ? e.repeatUntil || null : null,
    date_idea_id: e.dateIdeaId || null,
  }
}

// Postgres returns times as HH:MM:SS; the app uses HH:MM.
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null)

// Signed URLs for private photos, reused until shortly before they expire.
const signed = new Map<string, { url: string; until: number }>()

function check<T>(res: { data: T; error: any }): T {
  if (res.error) throw new Error(res.error.message || 'Request failed')
  return res.data
}

export function createSupabaseBackend(): Backend {
  const sb = () => getSupabase() as SupabaseClient

  async function uid(): Promise<string> {
    const { data } = await sb().auth.getSession()
    const id = data.session?.user.id
    if (!id) throw new Error('You are signed out')
    return id
  }

  /** Returns the household's movie id for this TMDB movie, creating it once if needed. */
  async function ensureMovie(householdId: string, meta: MovieMeta): Promise<string> {
    const existing = check(
      await sb().from('movies').select('id').eq('household_id', householdId).eq('media_type', meta.kind).eq('tmdb_id', meta.tmdbId).maybeSingle(),
    ) as { id: string } | null
    if (existing) {
      // Refresh metadata when we have richer details (e.g. runtime, season count) than what is stored.
      if (meta.runtime || meta.seasonCount) await sb().from('movies').update(metaToRow(meta)).eq('id', existing.id)
      return existing.id
    }
    const me = await uid()
    const res = await sb()
      .from('movies')
      .insert({ ...metaToRow(meta), household_id: householdId, created_by: me })
      .select('id')
      .single()
    if (res.error) {
      // The other partner may have added it at the same moment.
      if (res.error.code === '23505') {
        const again = check(
          await sb().from('movies').select('id').eq('household_id', householdId).eq('media_type', meta.kind).eq('tmdb_id', meta.tmdbId).single(),
        ) as { id: string }
        return again.id
      }
      throw new Error(res.error.message)
    }
    return (res.data as { id: string }).id
  }

  return {
    mode: 'supabase',

    async getUser() {
      const { data } = await sb().auth.getSession()
      const u = data.session?.user
      return u ? { id: u.id, email: u.email ?? null } : null
    },

    onAuthChange(cb) {
      const { data } = sb().auth.onAuthStateChange((_e, session) => {
        const u = session?.user
        cb(u ? ({ id: u.id, email: u.email ?? null } satisfies SessionUser) : null)
      })
      return () => data.subscription.unsubscribe()
    },

    async signIn(login, password) {
      const { error } = await sb().auth.signInWithPassword({ email: loginToEmail(login), password })
      if (error) throw new Error(error.message === 'Invalid login credentials' ? 'That username and password don’t match.' : error.message)
    },

    async signOut() {
      await sb().auth.signOut()
    },

    async getMembership(): Promise<Membership | null> {
      const me = await uid()
      const mine = check(await sb().from('household_members').select('household_id').eq('user_id', me).maybeSingle()) as
        | { household_id: string }
        | null
      if (!mine) return null
      const [h, members] = await Promise.all([
        sb().from('households').select('id,name,invite_code').eq('id', mine.household_id).single(),
        sb().from('household_members').select('user_id,display_name,avatar').eq('household_id', mine.household_id).order('joined_at'),
      ])
      const hh = check(h) as any
      return {
        household: { id: hh.id, name: hh.name, inviteCode: hh.invite_code },
        members: (check(members) as any[]).map((m) => ({ userId: m.user_id, displayName: m.display_name, avatar: m.avatar })),
      }
    },

    async createHousehold(name, displayName, avatar) {
      check(await sb().rpc('create_household', { p_name: name, p_display_name: displayName, p_avatar: avatar }))
    },

    async joinHousehold(code, displayName, avatar) {
      check(await sb().rpc('join_household', { p_invite_code: code, p_display_name: displayName, p_avatar: avatar }))
    },

    async updateProfile(householdId, displayName, avatar) {
      const me = await uid()
      check(
        await sb()
          .from('household_members')
          .update({ display_name: displayName, avatar })
          .eq('household_id', householdId)
          .eq('user_id', me),
      )
    },

    async loadCollection(householdId): Promise<Collection> {
      const [movies, wl, wd, rt] = await Promise.all([
        sb().from('movies').select('*').eq('household_id', householdId),
        sb().from('watchlist_entries').select('id,movie_id,added_by,added_at').eq('household_id', householdId),
        sb().from('watched_records').select('id,movie_id,watched_on,added_by,created_at').eq('household_id', householdId),
        sb().from('movie_ratings').select('id,movie_id,user_id,tier,review,updated_at').eq('household_id', householdId),
      ])
      return {
        movies: (check(movies) as any[]).map(rowToMovie),
        watchlist: (check(wl) as any[]).map(
          (r): WatchlistEntry => ({ id: r.id, movieId: r.movie_id, addedBy: r.added_by, addedAt: r.added_at }),
        ),
        watched: (check(wd) as any[]).map(
          (r): WatchedRecord => ({ id: r.id, movieId: r.movie_id, watchedOn: r.watched_on, addedBy: r.added_by, createdAt: r.created_at }),
        ),
        ratings: (check(rt) as any[]).map(
          (r): Rating => ({ id: r.id, movieId: r.movie_id, userId: r.user_id, tier: r.tier, review: r.review, updatedAt: r.updated_at }),
        ),
      }
    },

    async addToWatchlist(householdId, meta) {
      const movieId = await ensureMovie(householdId, meta)
      const me = await uid()
      const res = await sb().from('watchlist_entries').insert({ household_id: householdId, movie_id: movieId, added_by: me })
      if (res.error && res.error.code !== '23505') throw new Error(res.error.message) // already on the list is fine
    },

    async removeFromWatchlist(entryId) {
      check(await sb().from('watchlist_entries').delete().eq('id', entryId))
    },

    async markWatched(householdId, meta, watchedOn) {
      const movieId = await ensureMovie(householdId, meta)
      const me = await uid()
      check(await sb().from('watched_records').insert({ household_id: householdId, movie_id: movieId, watched_on: watchedOn, added_by: me }))
      check(await sb().from('watchlist_entries').delete().eq('household_id', householdId).eq('movie_id', movieId))
    },

    async updateWatched(recordId, watchedOn) {
      check(await sb().from('watched_records').update({ watched_on: watchedOn }).eq('id', recordId))
    },

    async deleteWatched(recordId) {
      check(await sb().from('watched_records').delete().eq('id', recordId))
    },

    async saveRating(householdId, meta, tier, review) {
      const movieId = await ensureMovie(householdId, meta)
      const me = await uid()
      check(
        await sb()
          .from('movie_ratings')
          .upsert({ household_id: householdId, movie_id: movieId, user_id: me, tier, review }, { onConflict: 'movie_id,user_id' }),
      )
    },

    async deleteRating(movieId) {
      const me = await uid()
      check(await sb().from('movie_ratings').delete().eq('movie_id', movieId).eq('user_id', me))
    },

    async loadFood(householdId): Promise<FoodData> {
      const [places, visits, ratings] = await Promise.all([
        sb().from('food_places').select('*').eq('household_id', householdId),
        sb().from('food_visits').select('id,place_id,visited_on,added_by,created_at').eq('household_id', householdId),
        sb().from('food_ratings').select('id,place_id,user_id,tier,review,photos,updated_at').eq('household_id', householdId),
      ])
      return {
        places: (check(places) as any[]).map(
          (r): FoodPlace => ({
            id: r.id,
            googlePlaceId: r.google_place_id,
            name: r.name,
            cuisine: r.cuisine,
            area: r.area,
            priceLevel: r.price_level,
            notes: r.notes,
            addedBy: r.added_by,
            createdAt: r.created_at,
          }),
        ),
        visits: (check(visits) as any[]).map(
          (r): FoodVisit => ({ id: r.id, placeId: r.place_id, visitedOn: r.visited_on, addedBy: r.added_by, createdAt: r.created_at }),
        ),
        ratings: (check(ratings) as any[]).map(
          (r): FoodRating => ({
            id: r.id,
            placeId: r.place_id,
            userId: r.user_id,
            tier: r.tier,
            review: r.review,
            photos: r.photos ?? [],
            updatedAt: r.updated_at,
          }),
        ),
      }
    },

    async addPlace(householdId, input) {
      const me = await uid()
      const res = await sb()
        .from('food_places')
        .insert({ ...placeToRow(input), household_id: householdId, added_by: me })
        .select('id')
        .single()
      if (res.error) {
        // Already on the list (perhaps the other partner added it at the same moment).
        if (res.error.code === '23505' && input.googlePlaceId) {
          const again = check(
            await sb().from('food_places').select('id').eq('household_id', householdId).eq('google_place_id', input.googlePlaceId).single(),
          ) as { id: string }
          return again.id
        }
        throw new Error(res.error.message)
      }
      return (res.data as { id: string }).id
    },

    async updatePlace(placeId, input) {
      check(await sb().from('food_places').update(placeToRow(input)).eq('id', placeId))
    },

    async deletePlace(placeId) {
      check(await sb().from('food_places').delete().eq('id', placeId))
    },

    async logVisit(householdId, placeId, visitedOn) {
      const me = await uid()
      check(await sb().from('food_visits').insert({ household_id: householdId, place_id: placeId, visited_on: visitedOn, added_by: me }))
    },

    async updateVisit(visitId, visitedOn) {
      check(await sb().from('food_visits').update({ visited_on: visitedOn }).eq('id', visitId))
    },

    async deleteVisit(visitId) {
      check(await sb().from('food_visits').delete().eq('id', visitId))
    },

    async saveFoodRating(householdId, placeId, tier, review, photos) {
      const me = await uid()
      check(
        await sb()
          .from('food_ratings')
          .upsert({ household_id: householdId, place_id: placeId, user_id: me, tier, review, photos }, { onConflict: 'place_id,user_id' }),
      )
    },

    async deleteFoodRating(placeId) {
      const me = await uid()
      check(await sb().from('food_ratings').delete().eq('place_id', placeId).eq('user_id', me))
    },

    subscribeFood(householdId, onChange) {
      const filter = `household_id=eq.${householdId}`
      const channel = sb().channel(`food-${householdId}`)
      for (const table of ['food_places', 'food_visits', 'food_ratings']) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, () => onChange())
        channel.on('postgres_changes', { event: 'DELETE', schema: 'public', table }, () => onChange())
      }
      channel.subscribe()
      return () => {
        void sb().removeChannel(channel)
      }
    },

    async loadDates(householdId): Promise<DateData> {
      const [ideas, done, ratings] = await Promise.all([
        sb().from('date_ideas').select('*').eq('household_id', householdId),
        sb().from('date_completions').select('id,idea_id,done_on,added_by,created_at').eq('household_id', householdId),
        sb().from('date_ratings').select('id,idea_id,user_id,tier,review,photos,updated_at').eq('household_id', householdId),
      ])
      return {
        ideas: (check(ideas) as any[]).map(
          (r): DateIdea => ({
            id: r.id,
            title: r.title,
            notes: r.notes,
            category: r.category,
            costLevel: r.cost_level,
            duration: r.duration,
            link: r.link,
            foodPlaceId: r.food_place_id,
            addedBy: r.added_by,
            createdAt: r.created_at,
          }),
        ),
        completions: (check(done) as any[]).map(
          (r): DateCompletion => ({ id: r.id, ideaId: r.idea_id, doneOn: r.done_on, addedBy: r.added_by, createdAt: r.created_at }),
        ),
        ratings: (check(ratings) as any[]).map(
          (r): DateRating => ({
            id: r.id,
            ideaId: r.idea_id,
            userId: r.user_id,
            tier: r.tier,
            review: r.review,
            photos: r.photos ?? [],
            updatedAt: r.updated_at,
          }),
        ),
      }
    },

    async addIdea(householdId, input) {
      const me = await uid()
      const data = check(await sb().from('date_ideas').insert({ ...ideaToRow(input), household_id: householdId, added_by: me }).select('id').single()) as {
        id: string
      }
      return data.id
    },

    async updateIdea(ideaId, input) {
      check(await sb().from('date_ideas').update(ideaToRow(input)).eq('id', ideaId))
    },

    async deleteIdea(ideaId) {
      check(await sb().from('date_ideas').delete().eq('id', ideaId))
    },

    async logDate(householdId, ideaId, doneOn) {
      const me = await uid()
      check(await sb().from('date_completions').insert({ household_id: householdId, idea_id: ideaId, done_on: doneOn, added_by: me }))
    },

    async updateDateDone(completionId, doneOn) {
      check(await sb().from('date_completions').update({ done_on: doneOn }).eq('id', completionId))
    },

    async deleteDateDone(completionId) {
      check(await sb().from('date_completions').delete().eq('id', completionId))
    },

    async saveDateRating(householdId, ideaId, tier, review, photos) {
      const me = await uid()
      check(
        await sb()
          .from('date_ratings')
          .upsert({ household_id: householdId, idea_id: ideaId, user_id: me, tier, review, photos }, { onConflict: 'idea_id,user_id' }),
      )
    },

    async deleteDateRating(ideaId) {
      const me = await uid()
      check(await sb().from('date_ratings').delete().eq('idea_id', ideaId).eq('user_id', me))
    },

    subscribeDates(householdId, onChange) {
      const filter = `household_id=eq.${householdId}`
      const channel = sb().channel(`dates-${householdId}`)
      for (const table of ['date_ideas', 'date_completions', 'date_ratings']) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, () => onChange())
        channel.on('postgres_changes', { event: 'DELETE', schema: 'public', table }, () => onChange())
      }
      channel.subscribe()
      return () => {
        void sb().removeChannel(channel)
      }
    },

    async loadTasks(householdId): Promise<TaskData> {
      const [tasks, done] = await Promise.all([
        sb().from('tasks').select('*').eq('household_id', householdId),
        sb().from('task_completions').select('id,task_id,done_by,done_at,due_on').eq('household_id', householdId),
      ])
      return {
        tasks: (check(tasks) as any[]).map(
          (r): Task => ({
            id: r.id,
            title: r.title,
            notes: r.notes,
            dueOn: r.due_on,
            forUser: r.for_user,
            repeatUnit: r.repeat_unit,
            repeatEvery: r.repeat_every,
            repeatAnchor: r.repeat_anchor,
            doneAt: r.done_at,
            doneBy: r.done_by,
            addedBy: r.added_by,
            createdAt: r.created_at,
          }),
        ),
        completions: (check(done) as any[]).map(
          (r): TaskCompletion => ({ id: r.id, taskId: r.task_id, doneBy: r.done_by, doneAt: r.done_at, dueOn: r.due_on }),
        ),
      }
    },

    async addTask(householdId, input) {
      const me = await uid()
      const data = check(await sb().from('tasks').insert({ ...taskToRow(input), repeat_anchor: input.dueOn || null, household_id: householdId, added_by: me }).select('id').single()) as {
        id: string
      }
      return data.id
    },

    async updateTask(taskId, input, dueChanged) {
      // A person setting the due date also sets the day that monthly and yearly repeats keep.
      const row = dueChanged ? { ...taskToRow(input), repeat_anchor: input.dueOn || null } : taskToRow(input)
      check(await sb().from('tasks').update(row).eq('id', taskId))
    },

    async deleteTask(taskId) {
      check(await sb().from('tasks').delete().eq('id', taskId))
    },

    async completeTask(taskId, expectedDue, today) {
      return check(await sb().rpc('complete_task', { p_task: taskId, p_expected_due: expectedDue, p_today: today })) as boolean
    },

    async undoTaskCompletion(completionId) {
      return check(await sb().rpc('undo_task_completion', { p_completion: completionId })) as boolean
    },

    subscribeTasks(householdId, onChange) {
      const filter = `household_id=eq.${householdId}`
      const channel = sb().channel(`tasks-${householdId}`)
      for (const table of ['tasks', 'task_completions']) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, () => onChange())
        channel.on('postgres_changes', { event: 'DELETE', schema: 'public', table }, () => onChange())
      }
      channel.subscribe()
      return () => {
        void sb().removeChannel(channel)
      }
    },

    async loadCalendar(householdId) {
      const rows = check(await sb().from('calendar_events').select('*').eq('household_id', householdId)) as any[]
      return {
        events: rows.map(
          (r): CalendarEvent => ({
            id: r.id,
            title: r.title,
            notes: r.notes,
            location: r.location,
            startsOn: r.starts_on,
            endsOn: r.ends_on,
            startTime: hhmm(r.start_time),
            endTime: hhmm(r.end_time),
            category: r.category,
            forUser: r.for_user,
            repeatUnit: r.repeat_unit,
            repeatEvery: r.repeat_every,
            repeatUntil: r.repeat_until,
            dateIdeaId: r.date_idea_id,
            addedBy: r.added_by,
            createdAt: r.created_at,
          }),
        ),
      }
    },

    async addEvent(householdId, input) {
      const me = await uid()
      const data = check(await sb().from('calendar_events').insert({ ...eventToRow(input), household_id: householdId, added_by: me }).select('id').single()) as {
        id: string
      }
      return data.id
    },

    async updateEvent(eventId, input) {
      check(await sb().from('calendar_events').update(eventToRow(input)).eq('id', eventId))
    },

    async deleteEvent(eventId) {
      check(await sb().from('calendar_events').delete().eq('id', eventId))
    },

    subscribeCalendar(householdId, onChange) {
      const channel = sb()
        .channel(`calendar-${householdId}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'calendar_events', filter: `household_id=eq.${householdId}` }, () => onChange())
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'calendar_events' }, () => onChange())
      channel.subscribe()
      return () => {
        void sb().removeChannel(channel)
      }
    },

    async uploadPhoto(bucket, householdId, photo) {
      const me = await uid()
      const ext = photo.type === 'image/webp' ? 'webp' : photo.type === 'image/png' ? 'png' : 'jpg'
      const path = `${householdId}/${me}/${crypto.randomUUID()}.${ext}`
      check(await sb().storage.from(bucket).upload(path, photo, { contentType: photo.type || 'image/jpeg', upsert: false }))
      return path
    },

    async photoUrl(bucket, path) {
      const key = `${bucket}/${path}`
      const hit = signed.get(key)
      if (hit && hit.until > Date.now()) return hit.url
      const ttl = 60 * 60 * 24 // a day
      const data = check(await sb().storage.from(bucket).createSignedUrl(path, ttl)) as { signedUrl: string }
      signed.set(key, { url: data.signedUrl, until: Date.now() + (ttl - 600) * 1000 })
      return data.signedUrl
    },

    async deletePhotos(bucket, paths) {
      if (paths.length === 0) return
      check(await sb().storage.from(bucket).remove(paths))
      for (const p of paths) signed.delete(`${bucket}/${p}`)
    },

    async authHeaders() {
      const { data } = await sb().auth.getSession()
      const token = data.session?.access_token
      if (!token) throw new Error('You are signed out')
      return { Authorization: `Bearer ${token}`, apikey: SUPABASE_ANON_KEY }
    },

    subscribe(householdId, onChange, onStatus) {
      onStatus('connecting')
      const filter = `household_id=eq.${householdId}`
      const channel = sb().channel(`household-${householdId}`)
      for (const table of ['movies', 'watchlist_entries', 'watched_records', 'movie_ratings', 'household_members']) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, () => onChange())
        // Deletes can't be filtered by column, so listen for them separately.
        channel.on('postgres_changes', { event: 'DELETE', schema: 'public', table }, () => onChange())
      }
      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') onStatus('live')
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') onStatus('paused')
      })
      return () => {
        void sb().removeChannel(channel)
      }
    },
  }
}
