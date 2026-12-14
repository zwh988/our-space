import type { BudgetData, GoalEntry, SavingsGoal, SavingsGoalInput, CalendarData, CalendarEvent, CalendarEventInput, Expense, ExpenseData, ExpenseInput, ProductInput, RenovationData, RenovationItem, RenovationProduct, Collection, DateData, DateIdea, DateRating, FoodData, FoodPlace, FoodRating, Membership, Memory, MemoryData, MemoryInput, Movie, MovieMeta, NotificationPrefs, Rating, SessionUser, Task, TaskData, WatchedRecord, WatchlistEntry } from '../lib/types'
import type { Backend } from './backend'
import { DEFAULT_NOTIFICATION_PREFS } from '../lib/types'
import { DEMO_CATALOGUE, DEMO_SERIES } from './demoCatalogue'
import { withKind } from '../lib/media'
import { todayISO } from '../lib/format'
import { addDaysISO, addMonthsISO, nextDue } from '../lib/tasks'

/**
 * Local demo backend: everything lives in this browser's localStorage.
 * Two pretend partners; the signed-in one is kept per tab (sessionStorage),
 * so two tabs can act as the two people and see each other's changes.
 */

const KEY = 'our-space-demo-v2' // v2: adds series
const USER_KEY = 'our-space-demo-user'

export const DEMO_USERS: SessionUser[] = [
  { id: 'demo-alex', email: 'alex@demo' },
  { id: 'demo-sam', email: 'sam@demo' },
]

interface DemoDb extends Collection {
  membership: Membership
}

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2))
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString()
const dateAgo = (n: number) => daysAgo(n).slice(0, 10)

function seed(): DemoDb {
  const pick = (id: number) => [...DEMO_CATALOGUE, ...DEMO_SERIES].find((m) => m.tmdbId === id)!
  const movies: Movie[] = []
  const add = (id: number, ago: number) => {
    const mv: Movie = { ...pick(id), id: uuid(), createdAt: daysAgo(ago) }
    movies.push(mv)
    return mv
  }
  const [a, s] = DEMO_USERS.map((u) => u.id)
  const wl = [add(129, 1), add(545611, 3), add(438631, 6), add(313369, 9), add(4935, 12), add(1124, 20)]
  const w1 = add(120467, 40)
  const w2 = add(150540, 30)
  const w3 = add(27205, 25)
  const w4 = add(372058, 15)
  wl.push(add(900002, 4), add(900005, 8)) // series on the watchlist
  const s1 = add(900001, 50)
  const s2 = add(900006, 18)
  const watched: WatchedRecord[] = [
    { id: uuid(), movieId: w1.id, watchedOn: dateAgo(35), addedBy: a, createdAt: daysAgo(35) },
    { id: uuid(), movieId: w2.id, watchedOn: dateAgo(22), addedBy: s, createdAt: daysAgo(22) },
    { id: uuid(), movieId: w3.id, watchedOn: dateAgo(10), addedBy: a, createdAt: daysAgo(10) },
    { id: uuid(), movieId: w4.id, watchedOn: dateAgo(2), addedBy: s, createdAt: daysAgo(2) },
    { id: uuid(), movieId: s1.id, watchedOn: dateAgo(44), addedBy: a, createdAt: daysAgo(44) },
    { id: uuid(), movieId: s2.id, watchedOn: null, addedBy: s, createdAt: daysAgo(18) },
  ]
  const r = (movieId: string, userId: string, tier: Rating['tier'], review: string | null, ago: number): Rating => ({
    id: uuid(),
    movieId,
    userId,
    tier,
    review,
    updatedAt: daysAgo(ago),
  })
  return {
    membership: {
      household: { id: 'demo-household', name: 'Our Space', inviteCode: 'DEMO2024' },
      members: [
        { userId: a, displayName: 'Alex', avatar: 'cat' },
        { userId: s, displayName: 'Sam', avatar: 'frog' },
      ],
    },
    movies,
    watchlist: wl.map((mv, i): WatchlistEntry => ({ id: uuid(), movieId: mv.id, addedBy: i % 2 ? s : a, addedAt: mv.createdAt })),
    watched,
    ratings: [
      r(w1.id, a, 'S', 'The pastel colours! Every frame looks like a cake box.', 34),
      r(w1.id, s, 'A', 'Charming and fast. Want to rewatch for the details.', 33),
      r(w2.id, s, 'S', 'Cried at the bing bong bit, not ashamed.', 21),
      r(w2.id, a, 'B', null, 20),
      r(w3.id, a, 'A', 'Still thinking about that ending.', 9),
      r(w4.id, s, 'A', null, 1),
      r(s1.id, a, 'S', 'The finale actually landed. Rare!', 43),
      r(s1.id, s, 'A', null, 42),
      r(s2.id, s, 'B', 'Fun, but season 4 dragged.', 17),
    ],
  }
}

function load(): DemoDb {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const db = JSON.parse(raw) as DemoDb
      db.movies = db.movies.map(withKind) // demo data saved before series existed
      return db
    }
  } catch {
    /* fall through to a fresh seed */
  }
  const db = seed()
  save(db)
  return db
}

function save(db: DemoDb) {
  localStorage.setItem(KEY, JSON.stringify(db))
  window.dispatchEvent(new Event('our-space-demo-change'))
}

/* ---- Food places (kept under its own key so older demo data stays valid) ---- */

const FOOD_KEY = 'our-space-demo-food-v1'

function seedFood(): FoodData {
  const [a, s] = DEMO_USERS.map((u) => u.id)
  const place = (p: Partial<FoodPlace> & Pick<FoodPlace, 'name'>, by: string, ago: number): FoodPlace => ({
    id: uuid(),
    googlePlaceId: null,
    cuisine: null,
    area: null,
    priceLevel: null,
    notes: null,
    addedBy: by,
    createdAt: daysAgo(ago),
    ...p,
  })
  const ramen = place({ googlePlaceId: 'demo-place-ramen', name: 'Noodle Lantern', cuisine: 'Ramen', area: 'Old Town', priceLevel: 2 }, a, 60)
  const pizza = place({ googlePlaceId: 'demo-place-pizza', name: 'Forno Piccolo', cuisine: 'Pizza', area: 'Riverside', priceLevel: 2 }, s, 45)
  const bakery = place({ googlePlaceId: 'demo-place-bakery', name: 'Crumb & Co.', cuisine: 'Bakery', area: 'Riverside', priceLevel: 1 }, s, 12)
  const cafe = place({ googlePlaceId: 'demo-place-cafe', name: 'The Paper Crane Café', cuisine: 'Cafe', area: 'Northfield', priceLevel: 1, notes: 'Sam’s friend says the matcha cake is unreal.' }, s, 5)
  const thai = place({ googlePlaceId: 'demo-place-thai', name: 'Little Basil', cuisine: 'Thai', area: 'Eastgate', priceLevel: 2 }, a, 9)
  const tapas = place({ googlePlaceId: 'demo-place-tapas', name: 'Casa Azul Tapas', cuisine: 'Spanish', area: 'Old Town', priceLevel: 3, notes: 'Anniversary idea? Book ahead.' }, a, 2)
  const stall = place({ name: 'Night market skewer stall', cuisine: 'Street food', area: 'Chinatown', priceLevel: 1, notes: 'Only on Fridays.' }, s, 20)
  const r = (placeId: string, userId: string, tier: FoodRating['tier'], review: string | null, ago: number): FoodRating => ({
    id: uuid(),
    placeId,
    userId,
    tier,
    review,
    photos: [],
    updatedAt: daysAgo(ago),
  })
  return {
    places: [ramen, pizza, bakery, cafe, thai, tapas, stall],
    visits: [
      { id: uuid(), placeId: ramen.id, visitedOn: dateAgo(50), addedBy: a, createdAt: daysAgo(50) },
      { id: uuid(), placeId: ramen.id, visitedOn: dateAgo(14), addedBy: s, createdAt: daysAgo(14) },
      { id: uuid(), placeId: pizza.id, visitedOn: null, addedBy: s, createdAt: daysAgo(40) },
      { id: uuid(), placeId: bakery.id, visitedOn: dateAgo(3), addedBy: s, createdAt: daysAgo(3) },
    ],
    ratings: [
      r(ramen.id, a, 'S', 'The broth! Get the spicy miso and an extra egg.', 13),
      r(ramen.id, s, 'A', 'Queue was long but worth it.', 13),
      r(pizza.id, a, 'B', null, 39),
      r(bakery.id, s, 'A', 'Cardamom buns sell out by 10.', 2),
    ],
  }
}

function loadFoodDb(): FoodData {
  try {
    const raw = localStorage.getItem(FOOD_KEY)
    if (raw) return JSON.parse(raw) as FoodData
  } catch {
    /* fall through to a fresh seed */
  }
  const db = seedFood()
  saveFoodDb(db)
  return db
}

function saveFoodDb(db: FoodData) {
  try {
    localStorage.setItem(FOOD_KEY, JSON.stringify(db))
  } catch {
    throw new Error('The demo’s browser storage is full. Remove some photos or reset the demo data.')
  }
}

/* ---- Date ideas ---- */

const DATES_KEY = 'our-space-demo-dates-v1'

function seedDates(): DateData {
  const [a, s] = DEMO_USERS.map((u) => u.id)
  const placeId = (name: string) => loadFoodDb().places.find((p) => p.name === name)?.id ?? null
  const idea = (p: Partial<DateIdea> & Pick<DateIdea, 'title'>, by: string, ago: number): DateIdea => ({
    id: uuid(),
    notes: null,
    category: null,
    costLevel: null,
    duration: null,
    link: null,
    foodPlaceId: null,
    addedBy: by,
    createdAt: daysAgo(ago),
    ...p,
  })
  const picnic = idea({ title: 'Sunset picnic at the lake', category: 'Outdoors', costLevel: 0, duration: 'evening', notes: 'Bring the striped blanket and the speaker.' }, s, 30)
  const pottery = idea({ title: 'Pottery class for two', category: 'Culture', costLevel: 2, duration: 'evening', link: 'https://example.com/pottery' }, a, 25)
  const fort = idea({ title: 'Blanket fort movie marathon', category: 'At home', costLevel: 0, duration: 'evening' }, a, 18)
  const hike = idea({ title: 'Ridge trail hike + bakery breakfast', category: 'Outdoors', costLevel: 1, duration: 'day', foodPlaceId: placeId('Crumb & Co.') }, s, 14)
  const tapas = idea({ title: 'Tapas and the jazz bar after', category: 'Food & drink', costLevel: 3, duration: 'evening', foodPlaceId: placeId('Casa Azul Tapas') }, a, 6)
  const stars = idea({ title: 'Stargazing drive out of town', category: 'Adventure', costLevel: 1, duration: 'evening', notes: 'Check the moon phase first.' }, s, 4)
  const cabin = idea({ title: 'Cabin weekend', category: 'Cosy', costLevel: 3, duration: 'weekend' }, s, 2)
  const cook = idea({ title: 'Cook a dish from a country neither of us has been to', category: 'At home', costLevel: 1, duration: 'short' }, a, 1)
  const r = (ideaId: string, userId: string, tier: DateRating['tier'], review: string | null, ago: number): DateRating => ({
    id: uuid(),
    ideaId,
    userId,
    tier,
    review,
    photos: [],
    updatedAt: daysAgo(ago),
  })
  return {
    ideas: [picnic, pottery, fort, hike, tapas, stars, cabin, cook],
    completions: [
      { id: uuid(), ideaId: picnic.id, doneOn: dateAgo(21), addedBy: s, createdAt: daysAgo(21) },
      { id: uuid(), ideaId: fort.id, doneOn: dateAgo(16), addedBy: a, createdAt: daysAgo(16) },
      { id: uuid(), ideaId: fort.id, doneOn: dateAgo(3), addedBy: s, createdAt: daysAgo(3) },
      { id: uuid(), ideaId: pottery.id, doneOn: null, addedBy: a, createdAt: daysAgo(10) },
    ],
    ratings: [
      r(picnic.id, s, 'S', 'Ducks stole a grape. Best evening in ages.', 20),
      r(picnic.id, a, 'A', null, 20),
      r(fort.id, a, 'A', 'The fort collapsed twice, ten out of ten.', 15),
      r(pottery.id, s, 'B', 'My bowl is a plate now.', 9),
    ],
  }
}

function loadDatesDb(): DateData {
  try {
    const raw = localStorage.getItem(DATES_KEY)
    if (raw) return JSON.parse(raw) as DateData
  } catch {
    /* fall through to a fresh seed */
  }
  const db = seedDates()
  saveDatesDb(db)
  return db
}

function saveDatesDb(db: DateData) {
  try {
    localStorage.setItem(DATES_KEY, JSON.stringify(db))
  } catch {
    throw new Error('The demo’s browser storage is full. Remove some photos or reset the demo data.')
  }
}

/* ---- Tasks ---- */

const TASKS_KEY = 'our-space-demo-tasks-v1'

function seedTasks(): TaskData {
  const [a, s] = DEMO_USERS.map((u) => u.id)
  const today = todayISO()
  const day = (n: number) => addDaysISO(today, n)
  const task = (p: Partial<Task> & Pick<Task, 'title'>, by: string, ago: number): Task => ({
    id: uuid(),
    notes: null,
    dueOn: null,
    forUser: null,
    repeatUnit: null,
    repeatEvery: 1,
    repeatAnchor: p.dueOn ?? null,
    doneAt: null,
    doneBy: null,
    addedBy: by,
    createdAt: daysAgo(ago),
    ...p,
  })
  const bins = task({ title: 'Put the bins out', dueOn: day(0), repeatUnit: 'week', notes: 'Recycling goes out every other week; check the calendar on the fridge.' }, s, 30)
  const plants = task({ title: 'Water the plants', dueOn: day(1), repeatUnit: 'day', repeatEvery: 3 }, a, 20)
  const boiler = task({ title: 'Book the boiler service', dueOn: day(40), repeatUnit: 'year', forUser: a }, a, 25)
  const library = task({ title: 'Return the library books', dueOn: day(-2), forUser: s }, s, 9)
  const card = task({ title: 'Buy a birthday card for Mum', dueOn: day(3), notes: 'Something with a cat on it.' }, a, 4)
  const door = task({ title: 'Fix the squeaky bedroom door', forUser: a }, s, 12)
  const permit = task({ title: 'Renew the parking permit', dueOn: day(-3), forUser: s, doneAt: daysAgo(4), doneBy: s }, s, 15)
  return {
    tasks: [bins, plants, boiler, library, card, door, permit],
    completions: [
      { id: uuid(), taskId: bins.id, doneBy: a, doneAt: daysAgo(7), dueOn: day(-7) },
      { id: uuid(), taskId: plants.id, doneBy: s, doneAt: daysAgo(2), dueOn: day(-2) },
      { id: uuid(), taskId: permit.id, doneBy: s, doneAt: daysAgo(4), dueOn: day(-3) },
    ],
  }
}

function loadTasksDb(): TaskData {
  try {
    const raw = localStorage.getItem(TASKS_KEY)
    if (raw) return JSON.parse(raw) as TaskData
  } catch {
    /* fall through to a fresh seed */
  }
  const db = seedTasks()
  saveTasksDb(db)
  return db
}

function saveTasksDb(db: TaskData) {
  localStorage.setItem(TASKS_KEY, JSON.stringify(db))
}

/* ---- Calendar ---- */

const CALENDAR_KEY = 'our-space-demo-calendar-v1'

function seedCalendar(): CalendarData {
  const [a, s] = DEMO_USERS.map((u) => u.id)
  const today = todayISO()
  const day = (n: number) => addDaysISO(today, n)
  const ideaId = (title: string) => loadDatesDb().ideas.find((i) => i.title === title)?.id ?? null
  const ev = (p: Partial<CalendarEvent> & Pick<CalendarEvent, 'title' | 'startsOn'>, by: string): CalendarEvent => ({
    id: uuid(),
    notes: null,
    location: null,
    endsOn: null,
    startTime: null,
    endTime: null,
    category: 'us',
    forUser: null,
    repeatUnit: null,
    repeatEvery: 1,
    repeatUntil: null,
    dateIdeaId: null,
    reminderMinutes: 60,
    addedBy: by,
    createdAt: daysAgo(10),
    ...p,
  })
  return {
    events: [
      ev({ title: 'Dinner at Mia & Tom’s', startsOn: day(2), startTime: '19:00', endTime: '22:30', category: 'family', location: '12 Orchard Lane', notes: 'Bring dessert.' }, s),
      ev({ title: 'Dentist', startsOn: day(5), startTime: '09:30', forUser: a }, a),
      ev({ title: 'Quarterly review', startsOn: day(1), startTime: '14:00', endTime: '15:30', category: 'work', forUser: s }, s),
      ev({ title: 'Lake weekend', startsOn: day(12), endsOn: day(14), category: 'travel', location: 'Lakeside Cabins', notes: 'Check-in from 3pm.' }, a),
      ev({ title: 'Sam’s birthday', startsOn: addMonthsISO(day(20), -12 * 30), repeatUnit: 'year', category: 'birthday', forUser: s }, a),
      ev({ title: 'Pottery class', startsOn: day(9), startTime: '18:30', endTime: '20:30', dateIdeaId: ideaId('Pottery class for two') }, a),
      ev({ title: 'Tapas and the jazz bar after', startsOn: day(-2), startTime: '19:30', dateIdeaId: ideaId('Tapas and the jazz bar after') }, s),
      ev({ title: 'Book club', startsOn: day(-10), startTime: '19:00', repeatUnit: 'week', repeatEvery: 2, category: 'family', forUser: a }, a),
    ],
  }
}

function loadCalendarDb(): CalendarData {
  try {
    const raw = localStorage.getItem(CALENDAR_KEY)
    // Events saved before reminders existed remind an hour before, like the database default.
    if (raw) {
      const db = JSON.parse(raw) as CalendarData
      for (const e of db.events) if (e.reminderMinutes === undefined) e.reminderMinutes = 60
      return db
    }
  } catch {
    /* fall through to a fresh seed */
  }
  const db = seedCalendar()
  saveCalendarDb(db)
  return db
}

function saveCalendarDb(db: CalendarData) {
  localStorage.setItem(CALENDAR_KEY, JSON.stringify(db))
}

/* ---- Memories ---- */

const MEMORIES_KEY = 'our-space-demo-memories-v1'

function seedMemories(): MemoryData {
  const [a, s] = DEMO_USERS.map((u) => u.id)
  const today = todayISO()
  const yearsAgo = (n: number, days = 0) => addDaysISO(addMonthsISO(today, -12 * n), days)
  const movie = load().movies.find((m) => m.kind === 'movie')
  const idea = loadDatesDb().ideas[0]
  const memory = (p: Partial<Memory> & Pick<Memory, 'title'>, by: string): Memory => ({
    id: uuid(),
    happenedOn: null,
    note: null,
    photos: [],
    milestone: false,
    link: null,
    addedBy: by,
    createdAt: daysAgo(30),
    ...p,
  })
  return {
    memories: [
      memory({ title: 'Moved in together', happenedOn: yearsAgo(1), milestone: true, note: 'Boxes everywhere, pizza on the floor.' }, a),
      memory({ title: 'First date', happenedOn: yearsAgo(3, -40), milestone: true, note: 'Coffee that turned into dinner.' }, s),
      memory({ title: 'Movie night', happenedOn: dateAgo(20), link: movie ? { kind: 'movie', id: movie.id } : null }, s),
      memory({ title: idea ? `Date: ${idea.title}` : 'A date', happenedOn: dateAgo(55), link: idea ? { kind: 'date', id: idea.id } : null }, a),
      memory({ title: 'That rainy weekend', note: 'We never wrote down when.' }, a),
    ],
  }
}

function loadMemoriesDb(): MemoryData {
  try {
    const raw = localStorage.getItem(MEMORIES_KEY)
    if (raw) return JSON.parse(raw) as MemoryData
  } catch {
    /* fall through to a fresh seed */
  }
  const db = seedMemories()
  saveMemoriesDb(db)
  return db
}

function saveMemoriesDb(db: MemoryData) {
  localStorage.setItem(MEMORIES_KEY, JSON.stringify(db))
}

const cleanMemory = (m: MemoryInput): MemoryInput => ({ ...m, milestone: m.milestone && !!m.happenedOn })

/* ---- Expenses ---- */

const EXPENSES_KEY = 'our-space-demo-expenses-v1'

function seedExpenses(): ExpenseData {
  const [a, s] = DEMO_USERS.map((u) => u.id)
  const today = todayISO()
  const day = (n: number) => addDaysISO(today, n)
  const ex = (p: Partial<Expense> & Pick<Expense, 'description' | 'amountCents' | 'spentOn' | 'paidBy'>): Expense => ({
    id: uuid(),
    category: 'other',
    split: 'equal',
    otherShareCents: Math.floor(p.amountCents / 2),
    notes: null,
    receipt: null,
    addedBy: p.paidBy,
    createdAt: new Date(`${p.spentOn}T12:00:00Z`).toISOString(),
    ...p,
  })
  return {
    expenses: [
      ex({ description: 'Weekly shop', amountCents: 8640, spentOn: day(-1), paidBy: a, category: 'groceries' }),
      ex({ description: 'Ramen night', amountCents: 5200, spentOn: day(-3), paidBy: s, category: 'eating_out' }),
      ex({ description: 'Electricity bill', amountCents: 11890, spentOn: day(-6), paidBy: s, category: 'home' }),
      ex({ description: 'Concert tickets', amountCents: 16000, spentOn: day(-9), paidBy: a, category: 'fun', split: 'custom', otherShareCents: 8000, notes: 'Alex paid for both; Sam covers their own ticket.' }),
      ex({ description: 'Birthday flowers for Sam', amountCents: 4500, spentOn: day(-12), paidBy: a, category: 'gifts', split: 'none', otherShareCents: 0 }),
      ex({ description: 'Haircut', amountCents: 3500, spentOn: day(-14), paidBy: s, category: 'health', split: 'other', otherShareCents: 3500, notes: 'Sam paid for Alex’s.' }),
      ex({ description: 'Train to the coast', amountCents: 6400, spentOn: day(-20), paidBy: s, category: 'transport' }),
      ex({ description: 'Market produce', amountCents: 3150, spentOn: day(-35), paidBy: a, category: 'groceries' }),
      ex({ description: 'Weekend cabin', amountCents: 42000, spentOn: day(-40), paidBy: s, category: 'travel', split: 'custom', otherShareCents: 25000 }),
    ],
    settlements: [{ id: uuid(), amountCents: 10000, paidBy: a, paidTo: s, settledOn: day(-30), note: 'Bank transfer', addedBy: a, createdAt: new Date(`${day(-30)}T12:00:00Z`).toISOString() }],
  }
}

function loadExpensesDb(): ExpenseData {
  try {
    const raw = localStorage.getItem(EXPENSES_KEY)
    if (raw) return JSON.parse(raw) as ExpenseData
  } catch {
    /* fall through to a fresh seed */
  }
  const db = seedExpenses()
  saveExpensesDb(db)
  return db
}

function saveExpensesDb(db: ExpenseData) {
  localStorage.setItem(EXPENSES_KEY, JSON.stringify(db))
}

const cleanExpense = (e: ExpenseInput): ExpenseInput => ({
  description: e.description,
  amountCents: e.amountCents,
  spentOn: e.spentOn,
  paidBy: e.paidBy,
  category: e.category,
  split: e.split,
  otherShareCents: e.otherShareCents,
  notes: e.notes,
  receipt: e.receipt,
})

/* ---- Budgets and savings goals ---- */

const BUDGETS_KEY = 'our-space-demo-budgets-v1'
const NOTIFY_KEY = 'our-space-demo-notify-v1'

function seedBudgets(): BudgetData {
  const [a, s] = DEMO_USERS.map((u) => u.id)
  const today = todayISO()
  const from = addMonthsISO(`${today.slice(0, 7)}-01`, -2).slice(0, 7)
  const budget = (category: BudgetData['budgets'][number]['category'], dollars: number) => ({ id: uuid(), category, month: from, amountCents: dollars * 100 })
  const created = new Date(`${addMonthsISO(today, -6)}T12:00:00Z`).toISOString()
  const goal = (p: Partial<SavingsGoal> & Pick<SavingsGoal, 'name' | 'targetCents'>): SavingsGoal => ({
    id: uuid(),
    targetDate: null,
    startCents: 0,
    color: 'sun',
    note: null,
    archived: false,
    addedBy: a,
    createdAt: created,
    ...p,
  })
  const wedding = goal({ name: 'Wedding', targetCents: 3000000, targetDate: addMonthsISO(today, 18), startCents: 500000, color: 'rose', note: 'Venue deposit due a year before.' })
  const reno = goal({ name: 'Renovation fund', targetCents: 1500000, color: 'sun' })
  const home = goal({ name: 'Mortgage deposit', targetCents: 6000000, targetDate: addMonthsISO(today, 36), startCents: 1200000, color: 'sky' })
  const sofa = goal({ name: 'New sofa', targetCents: 120000, color: 'mint' })
  const entry = (g: SavingsGoal, dollars: number, person: string, monthsAgo: number, note: string | null = null): GoalEntry => {
    const on = addDaysISO(addMonthsISO(today, -monthsAgo), -2)
    return { id: uuid(), goalId: g.id, amountCents: dollars * 100, person, addedOn: on, note, addedBy: person, createdAt: new Date(`${on}T12:00:00Z`).toISOString() }
  }
  return {
    budgets: [budget('total', 2000), budget('groceries', 600), budget('eating_out', 40), budget('home', 400), budget('fun', 200), budget('transport', 150)],
    goals: [wedding, reno, home, sofa],
    entries: [
      ...[5, 4, 3, 2, 1, 0].flatMap((m) => [entry(wedding, 600, a, m), entry(wedding, 600, s, m)]),
      entry(wedding, -1500, s, 1, 'Photographer deposit'),
      entry(reno, 2000, a, 3),
      entry(reno, 1500, s, 1),
      ...[5, 3, 1].map((m) => entry(home, 2500, m === 3 ? s : a, m)),
      entry(sofa, 700, a, 4),
      entry(sofa, 500, s, 2),
    ],
  }
}

function loadBudgetsDb(): BudgetData {
  try {
    const raw = localStorage.getItem(BUDGETS_KEY)
    if (raw) return JSON.parse(raw) as BudgetData
  } catch {
    /* fall through to a fresh seed */
  }
  const db = seedBudgets()
  saveBudgetsDb(db)
  return db
}

function saveBudgetsDb(db: BudgetData) {
  localStorage.setItem(BUDGETS_KEY, JSON.stringify(db))
}

const cleanGoal = (g: SavingsGoalInput): SavingsGoalInput => ({
  name: g.name,
  targetCents: g.targetCents,
  targetDate: g.targetDate,
  startCents: g.startCents,
  color: g.color,
  note: g.note,
  archived: g.archived,
})

/* ---- Renovation ---- */

const RENOVATION_KEY = 'our-space-demo-renovation-v1'

function seedRenovation(): RenovationData {
  const [a, s] = DEMO_USERS.map((u) => u.id)
  const created = daysAgo(20)
  const data: RenovationData = { rooms: [], items: [], products: [], wants: [] }
  const room = (name: string, budget: number | null) => {
    const id = uuid()
    data.rooms.push({ id, name, budgetCents: budget === null ? null : budget * 100, position: data.rooms.length, addedBy: a, createdAt: created })
    return id
  }
  const item = (roomId: string, name: string, budget: number | null, extra: Partial<RenovationItem> = {}) => {
    const id = uuid()
    data.items.push({ id, roomId, name, budgetCents: budget === null ? null : budget * 100, notes: null, chosenProductId: null, paidCents: null, boughtOn: null, addedBy: s, createdAt: created, ...extra })
    return id
  }
  const option = (itemId: string, name: string, price: number | null, extra: Partial<RenovationProduct> = {}) => {
    const id = uuid()
    data.products.push({ id, itemId, name, priceCents: price === null ? null : price * 100, link: null, dimensions: null, notes: null, photo: null, addedBy: a, createdAt: created, ...extra })
    return id
  }
  const want = (itemId: string, userId: string, mustHave: string | null, niceToHave: string | null) => data.wants.push({ id: uuid(), itemId, userId, mustHave, niceToHave })

  const kitchen = room('Kitchen', 4800)
  const fridge = item(kitchen, 'Fridge', 1500)
  option(fridge, 'Frostline 400 bottom freezer', 1390, { dimensions: '60 x 66 x 186 cm', link: 'https://example.com/frostline-400', notes: '- quiet\n- 2 year warranty' })
  const fridgeB = option(fridge, 'Coolbox Duo', 1690, { dimensions: '70 x 70 x 190 cm', link: 'https://example.com/coolbox-duo' })
  want(fridge, s, 'Freezer at the bottom', null)
  want(fridge, a, null, 'Ice maker')
  data.items.find((i) => i.id === fridge)!.chosenProductId = fridgeB
  const stove = item(kitchen, 'Stove', 800)
  want(stove, a, 'Induction', null)
  const hood = item(kitchen, 'Cooker hood', 300)
  const hoodA = option(hood, 'Slim 60 hood', 280)
  Object.assign(data.items.find((i) => i.id === hood)!, { chosenProductId: hoodA, paidCents: 26500, boughtOn: dateAgo(6) })
  item(kitchen, 'Wall clock', null)

  const living = room('Living room', 4100)
  const sofa = item(living, 'Sofa', 1000)
  option(sofa, 'Harbour 3-seat sofa', 1199, { dimensions: '220 x 95 x 80 cm', link: 'https://example.com/harbour' })
  option(sofa, 'Low modular sofa', 950)
  want(sofa, s, 'Washable covers', 'A chaise end')
  const fan = item(living, 'Ceiling fan', 300)
  option(fan, 'Breeze 52" DC fan', 299, { dimensions: '52 inch' })
  option(fan, 'Whisper 60" DC fan', 1930, { dimensions: '60 inch', notes: 'Very quiet' })
  item(living, 'TV', 2000)

  const bedroom = room('Bedroom', 3300)
  const mattress = item(bedroom, 'Mattress', 2000)
  Object.assign(data.items.find((i) => i.id === mattress)!, { paidCents: 180000, boughtOn: dateAgo(12) })
  const bedFan = item(bedroom, 'Ceiling fan', 300)
  want(bedFan, a, 'Has a light', null)

  const study = room('Study', null)
  const desk = item(study, 'Desk', null)
  option(desk, 'Sit-stand desk 160', 549)
  want(desk, a, null, 'Adjustable height')
  return data
}

function loadRenovationDb(): RenovationData {
  try {
    const raw = localStorage.getItem(RENOVATION_KEY)
    if (raw) return JSON.parse(raw) as RenovationData
  } catch {
    /* fall through to a fresh seed */
  }
  const db = seedRenovation()
  saveRenovationDb(db)
  return db
}

function saveRenovationDb(db: RenovationData) {
  localStorage.setItem(RENOVATION_KEY, JSON.stringify(db))
}

/** Removes an item's rows the way the database's cascades do. */
function dropItems(db: RenovationData, itemIds: Set<string>) {
  db.items = db.items.filter((i) => !itemIds.has(i.id))
  db.products = db.products.filter((p) => !itemIds.has(p.itemId))
  db.wants = db.wants.filter((w) => !itemIds.has(w.itemId))
}

const cleanProduct = (p: ProductInput): ProductInput => ({ name: p.name, priceCents: p.priceCents, link: p.link, dimensions: p.dimensions, notes: p.notes, photo: p.photo })

/** The same clean-up the Supabase backend does on the way in. */
function cleanEvent(input: CalendarEventInput): CalendarEventInput {
  return {
    ...input,
    endsOn: input.endsOn && input.endsOn !== input.startsOn ? input.endsOn : null,
    endTime: input.startTime ? input.endTime : null,
    repeatUntil: input.repeatUnit ? input.repeatUntil : null,
  }
}

const authListeners = new Set<(u: SessionUser | null) => void>()

function currentUser(): SessionUser | null {
  const id = sessionStorage.getItem(USER_KEY)
  return DEMO_USERS.find((u) => u.id === id) ?? null
}

function me(): string {
  const u = currentUser()
  if (!u) throw new Error('You are signed out')
  return u.id
}

const wait = () => new Promise((r) => setTimeout(r, 120))

function ensureMovie(db: DemoDb, meta: MovieMeta): Movie {
  let mv = db.movies.find((m) => m.kind === meta.kind && m.tmdbId === meta.tmdbId)
  if (!mv) {
    mv = { ...meta, id: uuid(), createdAt: new Date().toISOString() }
    db.movies.push(mv)
  }
  return mv
}

export function createDemoBackend(): Backend {
  return {
    mode: 'demo',

    async getUser() {
      return currentUser()
    },

    onAuthChange(cb) {
      authListeners.add(cb)
      return () => authListeners.delete(cb)
    },

    async signIn(email) {
      const u = DEMO_USERS.find((x) => x.email === email || x.id === email)
      if (!u) throw new Error('Pick one of the demo people')
      sessionStorage.setItem(USER_KEY, u.id)
      authListeners.forEach((l) => l(u))
    },

    async signOut() {
      sessionStorage.removeItem(USER_KEY)
      authListeners.forEach((l) => l(null))
    },

    async getMembership() {
      return load().membership
    },

    async createHousehold() {
      /* demo household already exists */
    },

    async joinHousehold() {
      /* demo household already exists */
    },

    async updateProfile(_hid, displayName, avatar) {
      await wait()
      const db = load()
      const m = db.membership.members.find((x) => x.userId === me())
      if (m) Object.assign(m, { displayName, avatar })
      save(db)
    },

    async loadCollection() {
      await wait()
      const { movies, watchlist, watched, ratings } = load()
      return { movies, watchlist, watched, ratings }
    },

    async addToWatchlist(_hid, meta) {
      await wait()
      const db = load()
      const mv = ensureMovie(db, meta)
      if (!db.watchlist.some((w) => w.movieId === mv.id)) {
        db.watchlist.push({ id: uuid(), movieId: mv.id, addedBy: me(), addedAt: new Date().toISOString() })
      }
      save(db)
    },

    async removeFromWatchlist(entryId) {
      await wait()
      const db = load()
      db.watchlist = db.watchlist.filter((w) => w.id !== entryId)
      save(db)
    },

    async markWatched(_hid, meta, watchedOn) {
      await wait()
      const db = load()
      const mv = ensureMovie(db, meta)
      db.watched.push({ id: uuid(), movieId: mv.id, watchedOn, addedBy: me(), createdAt: new Date().toISOString() })
      db.watchlist = db.watchlist.filter((w) => w.movieId !== mv.id)
      save(db)
    },

    async updateWatched(recordId, watchedOn) {
      await wait()
      const db = load()
      const rec = db.watched.find((w) => w.id === recordId)
      if (rec) rec.watchedOn = watchedOn
      save(db)
    },

    async deleteWatched(recordId) {
      await wait()
      const db = load()
      db.watched = db.watched.filter((w) => w.id !== recordId)
      save(db)
    },

    async saveRating(_hid, meta, tier, review) {
      await wait()
      const db = load()
      const mv = ensureMovie(db, meta)
      const uid = me()
      const existing = db.ratings.find((r) => r.movieId === mv.id && r.userId === uid)
      const now = new Date().toISOString()
      if (existing) Object.assign(existing, { tier, review, updatedAt: now })
      else db.ratings.push({ id: uuid(), movieId: mv.id, userId: uid, tier, review, updatedAt: now })
      save(db)
    },

    async deleteRating(movieId) {
      await wait()
      const db = load()
      const uid = me()
      db.ratings = db.ratings.filter((r) => !(r.movieId === movieId && r.userId === uid))
      save(db)
    },

    async loadFood() {
      await wait()
      return loadFoodDb()
    },

    async addPlace(_hid, input) {
      await wait()
      const db = loadFoodDb()
      const existing = input.googlePlaceId ? db.places.find((p) => p.googlePlaceId === input.googlePlaceId) : undefined
      if (existing) return existing.id
      const place: FoodPlace = { ...input, id: uuid(), addedBy: me(), createdAt: new Date().toISOString() }
      db.places.push(place)
      saveFoodDb(db)
      return place.id
    },

    async updatePlace(placeId, input) {
      await wait()
      const db = loadFoodDb()
      const p = db.places.find((x) => x.id === placeId)
      if (p) Object.assign(p, input)
      saveFoodDb(db)
    },

    async deletePlace(placeId) {
      await wait()
      const db = loadFoodDb()
      db.places = db.places.filter((p) => p.id !== placeId)
      db.visits = db.visits.filter((v) => v.placeId !== placeId)
      db.ratings = db.ratings.filter((r) => r.placeId !== placeId)
      saveFoodDb(db)
    },

    async logVisit(_hid, placeId, visitedOn) {
      await wait()
      const db = loadFoodDb()
      db.visits.push({ id: uuid(), placeId, visitedOn, addedBy: me(), createdAt: new Date().toISOString() })
      saveFoodDb(db)
    },

    async updateVisit(visitId, visitedOn) {
      await wait()
      const db = loadFoodDb()
      const v = db.visits.find((x) => x.id === visitId)
      if (v) v.visitedOn = visitedOn
      saveFoodDb(db)
    },

    async deleteVisit(visitId) {
      await wait()
      const db = loadFoodDb()
      db.visits = db.visits.filter((v) => v.id !== visitId)
      saveFoodDb(db)
    },

    async saveFoodRating(_hid, placeId, tier, review, photos) {
      await wait()
      const db = loadFoodDb()
      const uid = me()
      const now = new Date().toISOString()
      const existing = db.ratings.find((r) => r.placeId === placeId && r.userId === uid)
      if (existing) Object.assign(existing, { tier, review, photos, updatedAt: now })
      else db.ratings.push({ id: uuid(), placeId, userId: uid, tier, review, photos, updatedAt: now })
      saveFoodDb(db)
    },

    async deleteFoodRating(placeId) {
      await wait()
      const db = loadFoodDb()
      const uid = me()
      db.ratings = db.ratings.filter((r) => !(r.placeId === placeId && r.userId === uid))
      saveFoodDb(db)
    },

    subscribeFood(_hid, onChange) {
      const onStorage = (e: StorageEvent) => {
        if (e.key === FOOD_KEY) onChange()
      }
      window.addEventListener('storage', onStorage)
      return () => window.removeEventListener('storage', onStorage)
    },

    async loadDates() {
      await wait()
      return loadDatesDb()
    },

    async addIdea(_hid, input) {
      await wait()
      const db = loadDatesDb()
      const idea: DateIdea = { ...input, id: uuid(), addedBy: me(), createdAt: new Date().toISOString() }
      db.ideas.push(idea)
      saveDatesDb(db)
      return idea.id
    },

    async updateIdea(ideaId, input) {
      await wait()
      const db = loadDatesDb()
      const i = db.ideas.find((x) => x.id === ideaId)
      if (i) Object.assign(i, input)
      saveDatesDb(db)
    },

    async deleteIdea(ideaId) {
      await wait()
      const db = loadDatesDb()
      db.ideas = db.ideas.filter((i) => i.id !== ideaId)
      db.completions = db.completions.filter((c) => c.ideaId !== ideaId)
      db.ratings = db.ratings.filter((r) => r.ideaId !== ideaId)
      saveDatesDb(db)
      // Like the database: events that planned this idea keep their place, without the link.
      const cal = loadCalendarDb()
      for (const e of cal.events) if (e.dateIdeaId === ideaId) e.dateIdeaId = null
      saveCalendarDb(cal)
    },

    async logDate(_hid, ideaId, doneOn) {
      await wait()
      const db = loadDatesDb()
      db.completions.push({ id: uuid(), ideaId, doneOn, addedBy: me(), createdAt: new Date().toISOString() })
      saveDatesDb(db)
    },

    async updateDateDone(completionId, doneOn) {
      await wait()
      const db = loadDatesDb()
      const c = db.completions.find((x) => x.id === completionId)
      if (c) c.doneOn = doneOn
      saveDatesDb(db)
    },

    async deleteDateDone(completionId) {
      await wait()
      const db = loadDatesDb()
      db.completions = db.completions.filter((c) => c.id !== completionId)
      saveDatesDb(db)
    },

    async saveDateRating(_hid, ideaId, tier, review, photos) {
      await wait()
      const db = loadDatesDb()
      const uid = me()
      const now = new Date().toISOString()
      const existing = db.ratings.find((r) => r.ideaId === ideaId && r.userId === uid)
      if (existing) Object.assign(existing, { tier, review, photos, updatedAt: now })
      else db.ratings.push({ id: uuid(), ideaId, userId: uid, tier, review, photos, updatedAt: now })
      saveDatesDb(db)
    },

    async deleteDateRating(ideaId) {
      await wait()
      const db = loadDatesDb()
      const uid = me()
      db.ratings = db.ratings.filter((r) => !(r.ideaId === ideaId && r.userId === uid))
      saveDatesDb(db)
    },

    subscribeDates(_hid, onChange) {
      const onStorage = (e: StorageEvent) => {
        if (e.key === DATES_KEY) onChange()
      }
      window.addEventListener('storage', onStorage)
      return () => window.removeEventListener('storage', onStorage)
    },

    async loadTasks() {
      await wait()
      return loadTasksDb()
    },

    async addTask(_hid, input) {
      await wait()
      const db = loadTasksDb()
      const t: Task = {
        ...input,
        repeatUnit: input.dueOn ? input.repeatUnit : null,
        repeatAnchor: input.dueOn,
        id: uuid(),
        doneAt: null,
        doneBy: null,
        addedBy: me(),
        createdAt: new Date().toISOString(),
      }
      db.tasks.push(t)
      saveTasksDb(db)
      return t.id
    },

    async updateTask(taskId, input, dueChanged) {
      await wait()
      const db = loadTasksDb()
      const t = db.tasks.find((x) => x.id === taskId)
      if (t) {
        Object.assign(t, input, { repeatUnit: input.dueOn ? input.repeatUnit : null })
        if (dueChanged) t.repeatAnchor = input.dueOn
        if (t.repeatUnit && t.doneAt) throw new Error('A repeating task can’t be done; reopen it first')
      }
      saveTasksDb(db)
    },

    async deleteTask(taskId) {
      await wait()
      const db = loadTasksDb()
      db.tasks = db.tasks.filter((t) => t.id !== taskId)
      db.completions = db.completions.filter((c) => c.taskId !== taskId)
      saveTasksDb(db)
    },

    async completeTask(taskId, expectedDue, today) {
      await wait()
      const db = loadTasksDb()
      const t = db.tasks.find((x) => x.id === taskId)
      if (!t) throw new Error('task not found')
      if (t.doneAt || t.dueOn !== expectedDue) return false
      const now = new Date().toISOString()
      db.completions.push({ id: uuid(), taskId, doneBy: me(), doneAt: now, dueOn: t.dueOn })
      if (t.repeatUnit && t.dueOn) t.dueOn = nextDue(t.dueOn, t.repeatAnchor, t.repeatUnit, t.repeatEvery, today)
      else Object.assign(t, { doneAt: now, doneBy: me() })
      saveTasksDb(db)
      return true
    },

    async undoTaskCompletion(completionId) {
      await wait()
      const db = loadTasksDb()
      const c = db.completions.find((x) => x.id === completionId)
      if (!c) return false
      const later = db.completions.some((x) => x.taskId === c.taskId && x.id !== c.id && (x.doneAt > c.doneAt || (x.doneAt === c.doneAt && x.id > c.id)))
      if (later) return false
      db.completions = db.completions.filter((x) => x.id !== c.id)
      const t = db.tasks.find((x) => x.id === c.taskId)
      if (t?.repeatUnit) {
        if (c.dueOn) t.dueOn = c.dueOn
      } else if (t) Object.assign(t, { doneAt: null, doneBy: null })
      saveTasksDb(db)
      return true
    },

    subscribeTasks(_hid, onChange) {
      const onStorage = (e: StorageEvent) => {
        if (e.key === TASKS_KEY) onChange()
      }
      window.addEventListener('storage', onStorage)
      return () => window.removeEventListener('storage', onStorage)
    },

    async loadCalendar() {
      await wait()
      return loadCalendarDb()
    },

    async addEvent(_hid, input) {
      await wait()
      const db = loadCalendarDb()
      const e: CalendarEvent = { ...cleanEvent(input), id: uuid(), addedBy: me(), createdAt: new Date().toISOString() }
      db.events.push(e)
      saveCalendarDb(db)
      return e.id
    },

    async updateEvent(eventId, input) {
      await wait()
      const db = loadCalendarDb()
      const e = db.events.find((x) => x.id === eventId)
      if (e) Object.assign(e, cleanEvent(input))
      saveCalendarDb(db)
    },

    async deleteEvent(eventId) {
      await wait()
      const db = loadCalendarDb()
      db.events = db.events.filter((e) => e.id !== eventId)
      saveCalendarDb(db)
    },

    subscribeCalendar(_hid, onChange) {
      const onStorage = (e: StorageEvent) => {
        if (e.key === CALENDAR_KEY) onChange()
      }
      window.addEventListener('storage', onStorage)
      return () => window.removeEventListener('storage', onStorage)
    },

    async loadExpenses() {
      await wait()
      return loadExpensesDb()
    },

    async addExpense(_hid, input) {
      await wait()
      const db = loadExpensesDb()
      const id = uuid()
      db.expenses.push({ ...cleanExpense(input), id, addedBy: me(), createdAt: new Date().toISOString() })
      saveExpensesDb(db)
      return id
    },

    async updateExpense(expenseId, input) {
      await wait()
      const db = loadExpensesDb()
      const e = db.expenses.find((x) => x.id === expenseId)
      if (e) Object.assign(e, cleanExpense(input))
      saveExpensesDb(db)
    },

    async deleteExpense(expenseId) {
      await wait()
      const db = loadExpensesDb()
      db.expenses = db.expenses.filter((e) => e.id !== expenseId)
      saveExpensesDb(db)
    },

    async addSettlement(_hid, input) {
      await wait()
      const db = loadExpensesDb()
      db.settlements.push({ ...input, id: uuid(), addedBy: me(), createdAt: new Date().toISOString() })
      saveExpensesDb(db)
    },

    async deleteSettlement(settlementId) {
      await wait()
      const db = loadExpensesDb()
      db.settlements = db.settlements.filter((s) => s.id !== settlementId)
      saveExpensesDb(db)
    },

    subscribeExpenses(_hid, onChange) {
      const onStorage = (e: StorageEvent) => {
        if (e.key === EXPENSES_KEY) onChange()
      }
      window.addEventListener('storage', onStorage)
      return () => window.removeEventListener('storage', onStorage)
    },

    async loadBudgets() {
      await wait()
      return loadBudgetsDb()
    },

    async setBudgets(_hid, month, changes) {
      await wait()
      const db = loadBudgetsDb()
      const cats = new Set(changes.map((c) => c.category))
      db.budgets = db.budgets.filter((b) => !(cats.has(b.category) && b.month >= month))
      for (const c of changes) db.budgets.push({ id: uuid(), category: c.category, month, amountCents: c.amountCents })
      saveBudgetsDb(db)
    },

    async addGoal(_hid, input) {
      await wait()
      const db = loadBudgetsDb()
      const id = uuid()
      db.goals.push({ ...cleanGoal(input), id, addedBy: me(), createdAt: new Date().toISOString() })
      saveBudgetsDb(db)
      return id
    },

    async updateGoal(goalId, input) {
      await wait()
      const db = loadBudgetsDb()
      const g = db.goals.find((x) => x.id === goalId)
      if (g) Object.assign(g, cleanGoal(input))
      saveBudgetsDb(db)
    },

    async deleteGoal(goalId) {
      await wait()
      const db = loadBudgetsDb()
      db.goals = db.goals.filter((g) => g.id !== goalId)
      db.entries = db.entries.filter((e) => e.goalId !== goalId)
      saveBudgetsDb(db)
    },

    async addGoalEntry(_hid, input) {
      await wait()
      const db = loadBudgetsDb()
      db.entries.push({ goalId: input.goalId, amountCents: input.amountCents, person: input.person, addedOn: input.addedOn, note: input.note, id: uuid(), addedBy: me(), createdAt: new Date().toISOString() })
      saveBudgetsDb(db)
    },

    async deleteGoalEntry(entryId) {
      await wait()
      const db = loadBudgetsDb()
      db.entries = db.entries.filter((e) => e.id !== entryId)
      saveBudgetsDb(db)
    },

    subscribeBudgets(_hid, onChange) {
      const onStorage = (e: StorageEvent) => {
        if (e.key === BUDGETS_KEY) onChange()
      }
      window.addEventListener('storage', onStorage)
      return () => window.removeEventListener('storage', onStorage)
    },

    async loadRenovation() {
      await wait()
      return loadRenovationDb()
    },

    async addRoom(_hid, input) {
      await wait()
      const db = loadRenovationDb()
      if (db.rooms.some((r) => r.name.toLowerCase() === input.name.toLowerCase())) throw new Error('There’s already a room with that name')
      const id = uuid()
      db.rooms.push({ id, name: input.name, budgetCents: input.budgetCents, position: db.rooms.reduce((n, r) => Math.max(n, r.position + 1), 0), addedBy: me(), createdAt: new Date().toISOString() })
      saveRenovationDb(db)
      return id
    },

    async updateRoom(roomId, input) {
      await wait()
      const db = loadRenovationDb()
      if (db.rooms.some((r) => r.id !== roomId && r.name.toLowerCase() === input.name.toLowerCase())) throw new Error('There’s already a room with that name')
      const r = db.rooms.find((x) => x.id === roomId)
      if (r) Object.assign(r, { name: input.name, budgetCents: input.budgetCents })
      saveRenovationDb(db)
    },

    async deleteRoom(roomId) {
      await wait()
      const db = loadRenovationDb()
      dropItems(db, new Set(db.items.filter((i) => i.roomId === roomId).map((i) => i.id)))
      db.rooms = db.rooms.filter((r) => r.id !== roomId)
      saveRenovationDb(db)
    },

    async addItem(_hid, input) {
      await wait()
      const db = loadRenovationDb()
      const id = uuid()
      db.items.push({ ...input, id, chosenProductId: null, paidCents: null, boughtOn: null, addedBy: me(), createdAt: new Date().toISOString() })
      saveRenovationDb(db)
      return id
    },

    async updateItem(itemId, input) {
      await wait()
      const db = loadRenovationDb()
      const i = db.items.find((x) => x.id === itemId)
      if (i) Object.assign(i, { roomId: input.roomId, name: input.name, budgetCents: input.budgetCents, notes: input.notes })
      saveRenovationDb(db)
    },

    async deleteItem(itemId) {
      await wait()
      const db = loadRenovationDb()
      dropItems(db, new Set([itemId]))
      saveRenovationDb(db)
    },

    async chooseProduct(itemId, productId) {
      await wait()
      const db = loadRenovationDb()
      if (productId && !db.products.some((p) => p.id === productId && p.itemId === itemId)) throw new Error('the chosen option must be one of this item’s options')
      const i = db.items.find((x) => x.id === itemId)
      if (i) i.chosenProductId = productId
      saveRenovationDb(db)
    },

    async setBought(itemId, paidCents, boughtOn) {
      await wait()
      const db = loadRenovationDb()
      const i = db.items.find((x) => x.id === itemId)
      if (i) Object.assign(i, { paidCents, boughtOn: paidCents === null ? null : boughtOn })
      saveRenovationDb(db)
    },

    async addProduct(_hid, itemId, input) {
      await wait()
      const db = loadRenovationDb()
      const id = uuid()
      db.products.push({ ...cleanProduct(input), id, itemId, addedBy: me(), createdAt: new Date().toISOString() })
      saveRenovationDb(db)
      return id
    },

    async updateProduct(productId, input) {
      await wait()
      const db = loadRenovationDb()
      const p = db.products.find((x) => x.id === productId)
      if (p) Object.assign(p, cleanProduct(input))
      saveRenovationDb(db)
    },

    async deleteProduct(productId) {
      await wait()
      const db = loadRenovationDb()
      db.products = db.products.filter((p) => p.id !== productId)
      for (const i of db.items) if (i.chosenProductId === productId) i.chosenProductId = null
      saveRenovationDb(db)
    },

    async saveWant(_hid, itemId, userId, mustHave, niceToHave) {
      await wait()
      const db = loadRenovationDb()
      db.wants = db.wants.filter((w) => !(w.itemId === itemId && w.userId === userId))
      if (mustHave || niceToHave) db.wants.push({ id: uuid(), itemId, userId, mustHave, niceToHave })
      saveRenovationDb(db)
    },

    async importRenovation(_hid, batch) {
      await wait()
      const db = loadRenovationDb()
      const by = me()
      const now = new Date().toISOString()
      db.rooms.push(...batch.rooms.map((r) => ({ ...r, addedBy: by, createdAt: now })))
      db.items.push(...batch.items.map((i) => ({ ...i, chosenProductId: null, paidCents: null, boughtOn: null, addedBy: by, createdAt: now })))
      db.products.push(...batch.products.map((p) => ({ ...p, addedBy: by, createdAt: now })))
      db.wants.push(...batch.wants.map((w) => ({ ...w, id: uuid() })))
      saveRenovationDb(db)
    },

    subscribeRenovation(_hid, onChange) {
      const onStorage = (e: StorageEvent) => {
        if (e.key === RENOVATION_KEY) onChange()
      }
      window.addEventListener('storage', onStorage)
      return () => window.removeEventListener('storage', onStorage)
    },

    // Demo photos are stored inline as data URLs; the "path" is the image itself.
    async uploadPhoto(_bucket, _hid, photo) {
      await wait()
      return await new Promise<string>((resolve, reject) => {
        const fr = new FileReader()
        fr.onload = () => resolve(String(fr.result))
        fr.onerror = () => reject(new Error('Could not read the photo'))
        fr.readAsDataURL(photo)
      })
    },

    async photoUrl(_bucket, path) {
      return path
    },

    async deletePhotos() {
      /* inline photos disappear with the rating */
    },

    async loadMemories() {
      await wait()
      return loadMemoriesDb()
    },

    async addMemory(_hid, input) {
      await wait()
      const db = loadMemoriesDb()
      const m: Memory = { ...cleanMemory(input), id: uuid(), addedBy: me(), createdAt: new Date().toISOString() }
      db.memories.push(m)
      saveMemoriesDb(db)
      return m.id
    },

    async updateMemory(memoryId, input) {
      await wait()
      const db = loadMemoriesDb()
      const m = db.memories.find((x) => x.id === memoryId)
      if (m) Object.assign(m, cleanMemory(input))
      saveMemoriesDb(db)
    },

    async deleteMemory(memoryId) {
      await wait()
      const db = loadMemoriesDb()
      db.memories = db.memories.filter((m) => m.id !== memoryId)
      saveMemoriesDb(db)
    },

    subscribeMemories(_hid, onChange) {
      const onStorage = (e: StorageEvent) => {
        if (e.key === MEMORIES_KEY) onChange()
      }
      window.addEventListener('storage', onStorage)
      return () => window.removeEventListener('storage', onStorage)
    },

    // Notifications need the hosted backend; the demo only keeps the preferences.
    async loadNotificationPrefs() {
      try {
        const raw = localStorage.getItem(NOTIFY_KEY)
        if (raw) return { ...DEFAULT_NOTIFICATION_PREFS, ...(JSON.parse(raw) as Partial<NotificationPrefs>) }
      } catch {
        /* defaults */
      }
      return { ...DEFAULT_NOTIFICATION_PREFS }
    },

    async saveNotificationPrefs(p) {
      await wait()
      localStorage.setItem(NOTIFY_KEY, JSON.stringify(p))
    },

    async savePushSubscription() {
      throw new Error('Notifications need the hosted app (not the demo).')
    },

    async deletePushSubscription() {
      /* nothing stored */
    },

    async sendTestNotification() {
      throw new Error('Notifications need the hosted app (not the demo).')
    },

    async authHeaders() {
      return {}
    },

    subscribe(_hid, onChange, onStatus) {
      onStatus('live')
      const onStorage = (e: StorageEvent) => {
        if (e.key === KEY) onChange()
      }
      window.addEventListener('storage', onStorage) // other tabs
      return () => window.removeEventListener('storage', onStorage)
    },
  }
}

export function resetDemo() {
  localStorage.removeItem(KEY)
  localStorage.removeItem(FOOD_KEY)
  localStorage.removeItem(DATES_KEY)
  localStorage.removeItem(TASKS_KEY)
  localStorage.removeItem(CALENDAR_KEY)
  localStorage.removeItem(RENOVATION_KEY)
  localStorage.removeItem(EXPENSES_KEY)
  localStorage.removeItem(BUDGETS_KEY)
  localStorage.removeItem(NOTIFY_KEY)
  localStorage.removeItem(MEMORIES_KEY)
}
