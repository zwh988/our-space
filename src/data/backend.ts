import { DEMO_MODE } from '../lib/config'
import type { BudgetCategory, BudgetData, GoalEntryInput, SavingsGoalInput, CalendarData, CalendarEventInput, ExpenseData, ExpenseInput, SettlementInput, ItemInput, ProductInput, RenovationBatch, RenovationData, RoomInput, Collection, DateData, DateIdeaInput, FoodData, FoodPlaceInput, Membership, MemoryData, MemoryInput, MovieMeta, NotificationPrefs, PhotoBucket, PushSubscriptionInput, SessionUser, TaskData, TaskInput, Tier } from '../lib/types'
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

  loadTasks(householdId: string): Promise<TaskData>
  /** Returns the new task's id. */
  addTask(householdId: string, input: TaskInput): Promise<string>
  /** `dueChanged`: the person changed the due date, so repeats count from it from now on. */
  updateTask(taskId: string, input: TaskInput, dueChanged: boolean): Promise<void>
  deleteTask(taskId: string): Promise<void>
  /**
   * Ticks a task off: a one-off becomes done; a repeating one moves to its next date after `today`.
   * `expectedDue` is the due date the person saw; returns false (and changes nothing) when the task
   * was already ticked or changed meanwhile.
   */
  completeTask(taskId: string, expectedDue: string | null, today: string): Promise<boolean>
  /** Undoes a task's latest tick (reopens a one-off, or restores a repeat's due date). False if it isn't the latest. */
  undoTaskCompletion(completionId: string): Promise<boolean>
  subscribeTasks(householdId: string, onChange: () => void): () => void

  loadCalendar(householdId: string): Promise<CalendarData>
  /** Returns the new event's id. */
  addEvent(householdId: string, input: CalendarEventInput): Promise<string>
  updateEvent(eventId: string, input: CalendarEventInput): Promise<void>
  deleteEvent(eventId: string): Promise<void>
  subscribeCalendar(householdId: string, onChange: () => void): () => void

  loadRenovation(householdId: string): Promise<RenovationData>
  /** Returns the new room's id (it goes after the existing rooms). */
  addRoom(householdId: string, input: RoomInput): Promise<string>
  updateRoom(roomId: string, input: RoomInput): Promise<void>
  /** Deletes the room with its items, options and notes. */
  deleteRoom(roomId: string): Promise<void>
  addItem(householdId: string, input: ItemInput): Promise<string>
  updateItem(itemId: string, input: ItemInput): Promise<void>
  deleteItem(itemId: string): Promise<void>
  /** Picks one of the item's options (null = none). */
  chooseProduct(itemId: string, productId: string | null): Promise<void>
  /** Marks the item bought (`paidCents` set) or not bought (null). */
  setBought(itemId: string, paidCents: number | null, boughtOn: string | null): Promise<void>
  addProduct(householdId: string, itemId: string, input: ProductInput): Promise<string>
  updateProduct(productId: string, input: ProductInput): Promise<void>
  deleteProduct(productId: string): Promise<void>
  /** Saves one person's notes on an item; both empty removes them. */
  saveWant(householdId: string, itemId: string, userId: string, mustHave: string | null, niceToHave: string | null): Promise<void>
  /** Adds a whole batch (an import). If a step fails, the rooms it added are removed again. */
  importRenovation(householdId: string, batch: RenovationBatch): Promise<void>
  subscribeRenovation(householdId: string, onChange: () => void): () => void

  loadExpenses(householdId: string): Promise<ExpenseData>
  addExpense(householdId: string, input: ExpenseInput): Promise<string>
  updateExpense(expenseId: string, input: ExpenseInput): Promise<void>
  deleteExpense(expenseId: string): Promise<void>
  addSettlement(householdId: string, input: SettlementInput): Promise<void>
  deleteSettlement(settlementId: string): Promise<void>
  subscribeExpenses(householdId: string, onChange: () => void): () => void

  loadBudgets(householdId: string): Promise<BudgetData>
  /** Sets each category's budget from `month` ("2026-12") on; later changes to those categories are replaced. Null clears it. */
  setBudgets(householdId: string, month: string, changes: { category: BudgetCategory; amountCents: number | null }[]): Promise<void>
  addGoal(householdId: string, input: SavingsGoalInput): Promise<string>
  updateGoal(goalId: string, input: SavingsGoalInput): Promise<void>
  deleteGoal(goalId: string): Promise<void>
  addGoalEntry(householdId: string, input: GoalEntryInput): Promise<void>
  deleteGoalEntry(entryId: string): Promise<void>
  subscribeBudgets(householdId: string, onChange: () => void): () => void

  loadMemories(householdId: string): Promise<MemoryData>
  /** Returns the new memory's id. */
  addMemory(householdId: string, input: MemoryInput): Promise<string>
  updateMemory(memoryId: string, input: MemoryInput): Promise<void>
  deleteMemory(memoryId: string): Promise<void>
  subscribeMemories(householdId: string, onChange: () => void): () => void

  /** Stores one (already compressed) photo of mine; returns its storage path. */
  uploadPhoto(bucket: PhotoBucket, householdId: string, photo: Blob): Promise<string>
  /** A URL the browser can show for a stored photo (short-lived for private storage). */
  photoUrl(bucket: PhotoBucket, path: string): Promise<string>
  deletePhotos(bucket: PhotoBucket, paths: string[]): Promise<void>

  /** My notification preferences (defaults when I've never saved any). */
  loadNotificationPrefs(): Promise<NotificationPrefs>
  saveNotificationPrefs(prefs: NotificationPrefs): Promise<void>
  /** Stores this device's push subscription for me (replacing anyone else's for the same device). */
  savePushSubscription(sub: PushSubscriptionInput): Promise<void>
  deletePushSubscription(endpoint: string): Promise<void>
  /** Queues a test notification to my devices. */
  sendTestNotification(): Promise<void>

  /** Headers that authenticate the signed-in user to our own server endpoints (e.g. the TMDB proxy). */
  authHeaders(): Promise<Record<string, string>>

  /** Calls `onChange` when the other partner changes something. */
  subscribe(householdId: string, onChange: () => void, onStatus: (s: LiveStatus) => void): () => void
}

export const backend: Backend = DEMO_MODE ? createDemoBackend() : createSupabaseBackend()
