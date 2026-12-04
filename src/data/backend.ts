import { DEMO_MODE } from '../lib/config'
import type { Collection, DateData, DateIdeaInput, FoodData, FoodPlaceInput, Membership, MovieMeta, PhotoBucket, SessionUser, Tier } from '../lib/types'
import { createDemoBackend } from './demoBackend'
import { createSupabaseBackend } from './supabaseBackend'

export type LiveStatus = 'connecting' | 'live' | 'paused'

/**
 * Everything the UI needs from storage. Two implementations:
 * Supabase (real, shared between devices) and a local demo (this browser only).
 */
export interface Backend {
  mode: 'supabase' | 'demo'

  getUser(): Promise<SessionUser | null>
  onAuthChange(cb: (user: SessionUser | null) => void): () => void
  /** `login` is a username (or, for older accounts, a full email address). */
  signIn(login: string, password: string): Promise<void>
  signOut(): Promise<void>

  getMembership(): Promise<Membership | null>
  createHousehold(name: string, displayName: string, avatar: string): Promise<void>
  joinHousehold(inviteCode: string, displayName: string, avatar: string): Promise<void>
  updateProfile(householdId: string, displayName: string, avatar: string): Promise<void>

  loadCollection(householdId: string): Promise<Collection>
  /** Adds the movie (once per household) and puts it on the watchlist. */
  addToWatchlist(householdId: string, meta: MovieMeta): Promise<void>
  removeFromWatchlist(entryId: string): Promise<void>
  /** Records a viewing; also takes the movie off the watchlist. */
  markWatched(householdId: string, meta: MovieMeta, watchedOn: string | null): Promise<void>
  updateWatched(recordId: string, watchedOn: string | null): Promise<void>
  deleteWatched(recordId: string): Promise<void>
  saveRating(householdId: string, meta: MovieMeta, tier: Tier, review: string | null): Promise<void>
  deleteRating(movieId: string): Promise<void>

  loadFood(householdId: string): Promise<FoodData>
  /** Returns the place's id. A Google place already in the household returns the existing id. */
  addPlace(householdId: string, input: FoodPlaceInput): Promise<string>
  updatePlace(placeId: string, input: FoodPlaceInput): Promise<void>
  deletePlace(placeId: string): Promise<void>
  logVisit(householdId: string, placeId: string, visitedOn: string | null): Promise<void>
  updateVisit(visitId: string, visitedOn: string | null): Promise<void>
  deleteVisit(visitId: string): Promise<void>
  saveFoodRating(householdId: string, placeId: string, tier: Tier, review: string | null, photos: string[]): Promise<void>
  deleteFoodRating(placeId: string): Promise<void>
  subscribeFood(householdId: string, onChange: () => void): () => void

  loadDates(householdId: string): Promise<DateData>
  /** Returns the new idea's id. */
  addIdea(householdId: string, input: DateIdeaInput): Promise<string>
  updateIdea(ideaId: string, input: DateIdeaInput): Promise<void>
  deleteIdea(ideaId: string): Promise<void>
  logDate(householdId: string, ideaId: string, doneOn: string | null): Promise<void>
  updateDateDone(completionId: string, doneOn: string | null): Promise<void>
  deleteDateDone(completionId: string): Promise<void>
  saveDateRating(householdId: string, ideaId: string, tier: Tier, review: string | null, photos: string[]): Promise<void>
  deleteDateRating(ideaId: string): Promise<void>
  subscribeDates(householdId: string, onChange: () => void): () => void

  /** Stores one (already compressed) photo of mine; returns its storage path. */
  uploadPhoto(bucket: PhotoBucket, householdId: string, photo: Blob): Promise<string>
  /** A URL the browser can show for a stored photo (short-lived for private storage). */
  photoUrl(bucket: PhotoBucket, path: string): Promise<string>
  deletePhotos(bucket: PhotoBucket, paths: string[]): Promise<void>

  /** Headers that authenticate the signed-in user to our own server endpoints (e.g. the TMDB proxy). */
  authHeaders(): Promise<Record<string, string>>

  /** Calls `onChange` when the other partner changes something. */
  subscribe(householdId: string, onChange: () => void, onStatus: (s: LiveStatus) => void): () => void
}

export const backend: Backend = DEMO_MODE ? createDemoBackend() : createSupabaseBackend()
