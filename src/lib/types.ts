export type Tier = 'S' | 'A' | 'B' | 'C' | 'D'

/** What kind of title an item is. Both kinds share the same tables and screens. */
export type MediaKind = 'movie' | 'tv'

/** Title metadata (a movie or a series) as it comes from TMDB (or the demo catalogue). */
export interface MovieMeta {
  kind: MediaKind
  tmdbId: number
  title: string
  originalTitle?: string | null
  releaseDate?: string | null
  releaseYear?: number | null
  overview?: string | null
  tagline?: string | null
  posterPath?: string | null
  backdropPath?: string | null
  genres: string[]
  runtime?: number | null
  originalLanguage?: string | null
  tmdbRating?: number | null
  /** Series only. releaseDate/releaseYear hold the first air date. */
  seasonCount?: number | null
  episodeCount?: number | null
  lastAirYear?: number | null
  showStatus?: string | null
}

/** A movie stored in the household's collection. */
export interface Movie extends MovieMeta {
  id: string
  createdAt: string
}

export interface WatchlistEntry {
  id: string
  movieId: string
  addedBy: string | null
  addedAt: string
}

export interface WatchedRecord {
  id: string
  movieId: string
  watchedOn: string | null // YYYY-MM-DD; null = watched, date not remembered
  addedBy: string | null
  createdAt: string
}

export interface Rating {
  id: string
  movieId: string
  userId: string
  tier: Tier
  review: string | null
  updatedAt: string
}

export interface Member {
  userId: string
  displayName: string
  avatar: string
}

export interface Household {
  id: string
  name: string
  inviteCode: string
}

export interface Membership {
  household: Household
  members: Member[]
}

export interface Collection {
  movies: Movie[]
  watchlist: WatchlistEntry[]
  watched: WatchedRecord[]
  ratings: Rating[]
}

export interface SessionUser {
  id: string
  email: string | null
}

/* ---------------------------------------------------------------------------
 * Food places
 * ------------------------------------------------------------------------- */

/** The household's own fields for a place. Google details are fetched live, never stored. */
export interface FoodPlaceInput {
  googlePlaceId: string | null
  name: string
  cuisine: string | null
  area: string | null
  priceLevel: number | null // 1–4
  notes: string | null
}

export interface FoodPlace extends FoodPlaceInput {
  id: string
  addedBy: string | null
  createdAt: string
}

export interface FoodVisit {
  id: string
  placeId: string
  visitedOn: string | null // YYYY-MM-DD; null = visited, date not remembered
  addedBy: string | null
  createdAt: string
}

export interface FoodRating {
  id: string
  placeId: string
  userId: string
  tier: Tier
  review: string | null
  /** Storage paths of the author's own photos (at most 4). */
  photos: string[]
  updatedAt: string
}

export interface FoodData {
  places: FoodPlace[]
  visits: FoodVisit[]
  ratings: FoodRating[]
}

/** Private Storage buckets for people's own photos. */
export type PhotoBucket = 'food-photos' | 'date-photos' | 'renovation-photos' | 'receipt-photos' | 'memory-photos'

/* ---------------------------------------------------------------------------
 * Date ideas
 * ------------------------------------------------------------------------- */

export type DateDuration = 'short' | 'evening' | 'day' | 'weekend'

export interface DateIdeaInput {
  title: string
  notes: string | null
  category: string | null
  costLevel: number | null // 0 = free, 1–3
  duration: DateDuration | null
  link: string | null
  /** One of the household's food places ("dinner at X"). */
  foodPlaceId: string | null
}

export interface DateIdea extends DateIdeaInput {
  id: string
  addedBy: string | null
  createdAt: string
}

/** One time we did it. An idea with none is still "in the jar". */
export interface DateCompletion {
  id: string
  ideaId: string
  doneOn: string | null // YYYY-MM-DD; null = done, date not remembered
  addedBy: string | null
  createdAt: string
}

export interface DateRating {
  id: string
  ideaId: string
  userId: string
  tier: Tier
  review: string | null
  photos: string[]
  updatedAt: string
}

export interface DateData {
  ideas: DateIdea[]
  completions: DateCompletion[]
  ratings: DateRating[]
}

/* ---------------------------------------------------------------------------
 * Tasks
 * ------------------------------------------------------------------------- */

export type RepeatUnit = 'day' | 'week' | 'month' | 'year'

export interface TaskInput {
  title: string
  notes: string | null
  dueOn: string | null // YYYY-MM-DD; null = no due date
  /** Who it's for; null = either of us. */
  forUser: string | null
  /** null = doesn't repeat (a repeat needs a due date). */
  repeatUnit: RepeatUnit | null
  repeatEvery: number
}

export interface Task extends TaskInput {
  id: string
  /** The due date as a person last set it; monthly and yearly repeats keep its day. */
  repeatAnchor: string | null
  /** One-off tasks only: when it was ticked off (null = open). Repeating tasks are never done. */
  doneAt: string | null
  doneBy: string | null
  addedBy: string | null
  createdAt: string
}

/** One tick of a task, with the due date it fulfilled (undo puts it back). */
export interface TaskCompletion {
  id: string
  taskId: string
  doneBy: string | null
  doneAt: string
  dueOn: string | null
}

export interface TaskData {
  tasks: Task[]
  completions: TaskCompletion[]
}

/* ---------------------------------------------------------------------------
 * Calendar
 * ------------------------------------------------------------------------- */

export type EventCategory = 'us' | 'family' | 'work' | 'travel' | 'birthday'
export type EventRepeat = 'week' | 'month' | 'year'

/** Dates are YYYY-MM-DD and times HH:MM, both wall-clock (no time zone). */
export interface CalendarEventInput {
  title: string
  notes: string | null
  location: string | null
  startsOn: string
  /** null = a one-day event. */
  endsOn: string | null
  /** null = all day. */
  startTime: string | null
  endTime: string | null
  category: EventCategory
  /** Who it's for; null = both of us. */
  forUser: string | null
  repeatUnit: EventRepeat | null
  repeatEvery: number
  repeatUntil: string | null
  /** The date idea this plans ("Plan it" on an idea). */
  dateIdeaId: string | null
  /** Minutes before the start to send a reminder (all day: 1440 = the morning before, else the morning of); null = none. */
  reminderMinutes: EventReminder | null
}

export type EventReminder = 0 | 15 | 60 | 1440

export interface CalendarEvent extends CalendarEventInput {
  id: string
  addedBy: string | null
  createdAt: string
}

export interface CalendarData {
  events: CalendarEvent[]
}

/* ---------------------------------------------------------------------------
 * Renovation
 * ------------------------------------------------------------------------- */

/** Amounts are whole cents. */
export interface RoomInput {
  name: string
  budgetCents: number | null
}

export interface RenovationRoom extends RoomInput {
  id: string
  position: number
  addedBy: string | null
  createdAt: string
}

export interface ItemInput {
  roomId: string
  name: string
  budgetCents: number | null
  notes: string | null
}

export interface RenovationItem extends ItemInput {
  id: string
  chosenProductId: string | null
  /** Set once it's bought. */
  paidCents: number | null
  boughtOn: string | null
  addedBy: string | null
  createdAt: string
}

/** An option shortlisted for an item (a product). */
export interface ProductInput {
  name: string
  priceCents: number | null
  link: string | null
  dimensions: string | null
  notes: string | null
  /** Storage path of its photo. */
  photo: string | null
}

export interface RenovationProduct extends ProductInput {
  id: string
  itemId: string
  addedBy: string | null
  createdAt: string
}

/** One person's notes on an item: what they need and what they'd like. */
export interface RenovationWant {
  id: string
  itemId: string
  userId: string
  mustHave: string | null
  niceToHave: string | null
}

export interface RenovationData {
  rooms: RenovationRoom[]
  items: RenovationItem[]
  products: RenovationProduct[]
  wants: RenovationWant[]
}

/** A whole batch to add at once (an import). Ids are made by the caller so rows can refer to each other. */
export interface RenovationBatch {
  rooms: { id: string; name: string; budgetCents: number | null; position: number }[]
  items: { id: string; roomId: string; name: string; budgetCents: number | null; notes: string | null }[]
  products: ({ id: string; itemId: string } & ProductInput)[]
  wants: { itemId: string; userId: string; mustHave: string | null; niceToHave: string | null }[]
}

/* ---------------------------------------------------------------------------
 * Expenses
 * ------------------------------------------------------------------------- */

export type ExpenseCategory = 'groceries' | 'eating_out' | 'home' | 'transport' | 'travel' | 'fun' | 'gifts' | 'health' | 'other'
/** equal: half each · custom: any share · other: bought for the other person · none: not shared. */
export type ExpenseSplit = 'equal' | 'custom' | 'other' | 'none'

/** Amounts are whole cents. */
export interface ExpenseInput {
  description: string
  amountCents: number
  spentOn: string
  paidBy: string
  category: ExpenseCategory
  split: ExpenseSplit
  /** What the person who didn't pay owes the one who did. */
  otherShareCents: number
  notes: string | null
  /** Storage path of a receipt photo. */
  receipt: string | null
}

export interface Expense extends ExpenseInput {
  id: string
  addedBy: string | null
  createdAt: string
}

export interface SettlementInput {
  amountCents: number
  paidBy: string
  paidTo: string
  settledOn: string
  note: string | null
}

export interface Settlement extends SettlementInput {
  id: string
  addedBy: string | null
  createdAt: string
}

export interface ExpenseData {
  expenses: Expense[]
  settlements: Settlement[]
}

/* ---------------------------------------------------------------------------
 * Budgets and savings goals
 * ------------------------------------------------------------------------- */

/** An Expenses category, or 'total' for the overall monthly budget. */
export type BudgetCategory = ExpenseCategory | 'total'

/** "From this month on, this category's budget is X" (null clears it). Amounts are whole cents. */
export interface Budget {
  id: string
  category: BudgetCategory
  /** "2026-12" */
  month: string
  amountCents: number | null
}

export type GoalColor = 'sun' | 'mint' | 'sky' | 'rose' | 'lilac' | 'peach'

export interface SavingsGoalInput {
  name: string
  targetCents: number
  targetDate: string | null
  /** Already saved when the goal was set up. */
  startCents: number
  color: GoalColor
  note: string | null
  archived: boolean
}

export interface SavingsGoal extends SavingsGoalInput {
  id: string
  addedBy: string | null
  createdAt: string
}

export interface GoalEntryInput {
  goalId: string
  /** Positive: put in. Negative: taken out. */
  amountCents: number
  /** Who put it in (or took it out). */
  person: string
  addedOn: string
  note: string | null
}

export interface GoalEntry extends GoalEntryInput {
  id: string
  addedBy: string | null
  createdAt: string
}

export interface BudgetData {
  budgets: Budget[]
  goals: SavingsGoal[]
  entries: GoalEntry[]
}

/* ---------------------------------------------------------------------------
 * Notifications
 * ------------------------------------------------------------------------- */

export interface NotificationPrefs {
  tasks: boolean
  events: boolean
  activity: boolean
  /** Milestone anniversaries ("3 years ago today"). */
  anniversaries: boolean
  /** "08:30": when the morning task message (and all-day reminders) arrive. */
  morningTime: string
  /** Quiet hours for partner activity, "22:00"–"08:00"; both null = none. */
  quietStart: string | null
  quietEnd: string | null
  /** IANA time zone, e.g. "Asia/Singapore". */
  timeZone: string
}

export interface PushSubscriptionInput {
  endpoint: string
  p256dh: string
  auth: string
  device: string
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  tasks: true,
  events: true,
  activity: false,
  anniversaries: true,
  morningTime: '08:30',
  quietStart: '22:00',
  quietEnd: '08:00',
  timeZone: 'UTC',
}

/* ---------------------------------------------------------------------------
 * Memories
 * ------------------------------------------------------------------------- */

export type MemoryLinkKind = 'movie' | 'food' | 'date' | 'event'

/** The one thing in the app a memory points at (a movie or series, food place, date idea or event). */
export interface MemoryLink {
  kind: MemoryLinkKind
  id: string
}

export interface MemoryInput {
  title: string
  /** null = date not recorded (milestones always have one). */
  happenedOn: string | null
  note: string | null
  /** Paths in the `memory-photos` bucket, up to 10. */
  photos: string[]
  milestone: boolean
  link: MemoryLink | null
}

export interface Memory extends MemoryInput {
  id: string
  addedBy: string | null
  createdAt: string
}

export interface MemoryData {
  memories: Memory[]
}
