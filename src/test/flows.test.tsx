// End-to-end-ish flows against the local demo backend (tests run with `--mode demo`).
import { afterEach, describe, expect, it } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { DEMO_MODE } from '../lib/config'
import { backend } from '../data/backend'
import { addDaysISO, dueLabel } from '../lib/tasks'
import { formatDate, todayISO } from '../lib/format'

const SLOW = { timeout: 3000 }

async function openAs(hash: string) {
  window.location.hash = hash
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /continue as alex/i }, SLOW))
  return user
}

/** The open <dialog>'s contents. */
async function dialog(title: RegExp) {
  const heading = await screen.findByRole('heading', { name: title }, SLOW)
  return within(heading.closest('dialog')!)
}

describe('demo flows', () => {
  afterEach(() => backend.signOut())

  it('runs in demo mode', () => {
    expect(DEMO_MODE).toBe(true)
  })

  it('adds a food place to To try', async () => {
    const user = await openAs('#/together/food/to-try')
    await user.click(await screen.findByRole('button', { name: /add a place/i }, SLOW))
    const d = await dialog(/add a place/i)
    await user.type(d.getByLabelText('Name'), 'Test Diner')
    await user.click(d.getByRole('button', { name: 'Save to To try' }))
    expect(await screen.findByRole('button', { name: /test diner/i }, SLOW)).toBeInTheDocument()
  })

  it('adds a date idea, marks it done and rates it', async () => {
    const user = await openAs('#/together/dates/jar')
    await user.click(await screen.findByRole('button', { name: /add an idea/i }, SLOW))
    const add = await dialog(/^add a date idea$/i)
    await user.type(add.getByLabelText('Idea'), 'Night swim')
    await user.click(add.getByRole('button', { name: 'Put it in the jar' }))

    // The new idea's detail opens; mark it done today.
    const detail = within(await screen.findByRole('complementary', { name: 'Date idea details' }, SLOW))
    expect(await detail.findByRole('heading', { name: 'Night swim' }, SLOW)).toBeInTheDocument()
    await user.click(detail.getByRole('button', { name: 'We did this' }))
    const done = await dialog(/^when did you do it\?$/i)
    await user.click(done.getByRole('button', { name: 'Save' }))

    // Now it can be rated: pick a tier and save.
    const mine = within(await screen.findByRole('region', { name: /alex's rating/i }, SLOW))
    await user.click(await mine.findByRole('radio', { name: /^A\b/ }, SLOW))
    await user.type(mine.getByRole('textbox'), 'Cold but worth it')
    await user.click(mine.getByRole('button', { name: 'Save rating' }))
    expect(await mine.findByLabelText('Tier A, Excellent', {}, SLOW)).toBeInTheDocument()
    expect(mine.getByText('Cold but worth it')).toBeInTheDocument()

    // It has moved from the jar to Done.
    await user.click(screen.getByRole('link', { name: /^done/i }))
    expect(await screen.findByRole('button', { name: /night swim/i }, SLOW)).toBeInTheDocument()
  })

  it('adds a task, ticks it off and reopens it', async () => {
    const user = await openAs('#/household/tasks/open')
    await user.click(await screen.findByRole('button', { name: /add a task/i }, SLOW))
    const add = await dialog(/^add a task$/i)
    await user.type(add.getByLabelText('Task'), 'Descale the kettle')
    await user.click(add.getByRole('radio', { name: 'Today' }))
    await user.click(add.getByRole('radio', { name: 'Me' }))
    await user.click(add.getByRole('button', { name: 'Add task' }))

    // The new task's detail opens, due today and for me.
    const detail = within(await screen.findByRole('complementary', { name: 'Task details' }, SLOW))
    expect(await detail.findByRole('heading', { name: 'Descale the kettle' }, SLOW)).toBeInTheDocument()
    expect(detail.getByText(/due today/i)).toBeInTheDocument()

    // Tick it off from the list: it moves to Done (the detail follows it there).
    await user.click(screen.getByRole('checkbox', { name: 'Tick off “Descale the kettle”' }))
    expect(await detail.findByText(/done by you/i, {}, SLOW)).toBeInTheDocument()
    expect(await screen.findByRole('checkbox', { name: 'Reopen “Descale the kettle”' }, SLOW)).toBeChecked()
    expect(window.location.hash).toMatch(/^#\/household\/tasks\/done/)

    // Reopen it from the detail: back to Open, still due today.
    await user.click(detail.getByRole('button', { name: 'Reopen' }))
    expect(await screen.findByRole('checkbox', { name: 'Tick off “Descale the kettle”' }, SLOW)).not.toBeChecked()
    expect(window.location.hash).toMatch(/^#\/household\/tasks\/open/)
    expect(detail.getByText(/due today/i)).toBeInTheDocument()
  })

  it('ticks off a repeating task: it moves to its next date and can be undone', async () => {
    const user = await openAs('#/household/tasks/open')
    // The sample "Put the bins out" is weekly and due today.
    await user.click(await screen.findByRole('button', { name: /put the bins out/i }, SLOW))
    const detail = within(await screen.findByRole('complementary', { name: 'Task details' }, SLOW))
    expect(await detail.findByText(/due today/i, {}, SLOW)).toBeInTheDocument()
    await user.click(detail.getByRole('button', { name: 'Done for this time' }))
    // Weekly, so it's now due a week from today and the tick is in its history.
    await waitFor(() => expect(detail.queryByText(/due today/i)).not.toBeInTheDocument(), SLOW)
    expect(detail.getByText(dueLabel(addDaysISO(todayISO(), 7), todayISO()))).toBeInTheDocument()
    expect(detail.getAllByText(/^by you/)).toHaveLength(2) // last week's sample tick + this one
    expect(window.location.hash).toMatch(/^#\/household\/tasks\/open/)

    // Undo the tick from the history: due today again.
    await user.click(detail.getAllByRole('button', { name: 'Undo' })[0])
    expect(await detail.findByText(/due today/i, {}, SLOW)).toBeInTheDocument()
  })

  it('shows my tasks due soon on Home', async () => {
    await openAs('#/')
    const card = within((await screen.findByRole('heading', { name: 'To do' }, SLOW)).closest('section')!)
    expect(card.getByRole('button', { name: /put the bins out/i })).toBeInTheDocument()
    // Sam's overdue library books aren't Alex's to do.
    expect(card.queryByRole('button', { name: /library books/i })).not.toBeInTheDocument()
  })

  it('adds a timed event for today, shows it in the day, and deletes it', async () => {
    const user = await openAs('#/together/calendar')
    await user.click(await screen.findByRole('button', { name: /add an event/i }, SLOW))
    const add = await dialog(/^add an event$/i)
    await user.type(add.getByLabelText('Event'), 'Pub quiz')
    await user.click(add.getByLabelText('All day')) // untick: it has a time
    await user.type(add.getByLabelText('From'), '20:00')
    await user.click(add.getByRole('radio', { name: /family & friends/i }))
    await user.click(add.getByRole('button', { name: 'Add event' }))

    // The detail opens, and today's agenda lists it with its time.
    const detail = within(await screen.findByRole('complementary', { name: 'Event details' }, SLOW))
    expect(await detail.findByRole('heading', { name: 'Pub quiz' }, SLOW)).toBeInTheDocument()
    const agenda = within(screen.getByRole('region', { name: 'Today' }))
    expect(await agenda.findByRole('button', { name: /pub quiz.*20:00/i }, SLOW)).toBeInTheDocument()

    await user.click(detail.getByRole('button', { name: /delete this event/i }))
    const confirm = await dialog(/^delete this event\?$/i)
    await user.click(confirm.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(agenda.queryByRole('button', { name: /pub quiz/i })).not.toBeInTheDocument(), SLOW)
  })

  it('plans a date idea and confirms a past plan', async () => {
    const user = await openAs('#/together/dates/jar')
    // "Stargazing" isn't planned yet: plan it for today.
    await user.click(await screen.findByRole('button', { name: /stargazing drive/i }, SLOW))
    let detail = within(await screen.findByRole('complementary', { name: 'Date idea details' }, SLOW))
    await user.click(await detail.findByRole('button', { name: 'Plan it' }, SLOW))
    const plan = await dialog(/^add an event$/i)
    expect(plan.getByLabelText('Event')).toHaveValue('Stargazing drive out of town')
    await user.click(plan.getByRole('button', { name: 'Add event' }))
    // Planned for today, which also counts as "did you do it?".
    expect(await detail.findByText(/did you do it\?/i, {}, SLOW)).toBeInTheDocument()

    // The sample tapas date was planned two days ago and not marked done: confirm it.
    await user.click(screen.getByRole('button', { name: /tapas and the jazz bar/i }))
    detail = within(await screen.findByRole('complementary', { name: 'Date idea details' }, SLOW))
    await user.click(await detail.findByRole('button', { name: 'We did it' }, SLOW))
    // It moved to Done, with the planned date as the date you did it.
    await waitFor(() => expect(window.location.hash).toMatch(/^#\/together\/dates\/done/), SLOW)
    expect(await detail.findByText(formatDate(addDaysISO(todayISO(), -2)), {}, SLOW)).toBeInTheDocument()
  })

  it('shows what is coming up on Home', async () => {
    await openAs('#/')
    const card = within((await screen.findByRole('heading', { name: 'Coming up' }, SLOW)).closest('section')!)
    expect(card.getByRole('link', { name: /dinner at mia & tom/i })).toBeInTheDocument()
  })

  it('shows the renovation on the Household page', async () => {
    await openAs('#/household')
    const card = await screen.findByRole('link', { name: /renovation/i }, SLOW)
    await waitFor(() => expect(card).toHaveTextContent('10 items · 2 bought · $2,065 of $12,200 spent'), SLOW)
  })

  it('compares a room’s options, chooses one and marks it bought', async () => {
    const user = await openAs('#/household/renovation')
    const living = within(await screen.findByRole('region', { name: 'Living room' }, SLOW))
    await user.click(living.getByRole('button', { name: /^sofa/i }))
    const detail = within(await screen.findByRole('complementary', { name: 'Item details' }, SLOW))
    // The options show their price against the item's $1,000 budget.
    expect(await detail.findByText('$199 over budget', {}, SLOW)).toBeInTheDocument()
    expect(detail.getByText('$50 under budget')).toBeInTheDocument()
    expect(detail.getByText('Washable covers')).toBeInTheDocument()

    const low = within(detail.getByText('Low modular sofa').closest('li')!)
    await user.click(low.getByRole('button', { name: 'Choose this' }))
    expect(await low.findByRole('button', { name: 'Chosen' }, SLOW)).toBeInTheDocument()

    await user.click(detail.getByRole('button', { name: 'We bought it' }))
    const bought = await dialog(/^bought “sofa”$/i)
    expect(bought.getByLabelText('Amount paid')).toHaveValue('950')
    await user.clear(bought.getByLabelText('Amount paid'))
    await user.type(bought.getByLabelText('Amount paid'), '899.50')
    await user.click(bought.getByRole('button', { name: 'Save' }))
    expect(await detail.findByText(/Bought · \$899\.50/, {}, SLOW)).toBeInTheDocument()
    expect(within(living.getByRole('button', { name: /^sofa/i }).closest('li')!).getByText('Paid $899.50')).toBeInTheDocument()
  })

  it('adds an option with a price and a link', async () => {
    const user = await openAs('#/household/renovation')
    const kitchen = within(await screen.findByRole('region', { name: 'Kitchen' }, SLOW))
    await user.click(kitchen.getByRole('button', { name: /^stove/i }))
    const detail = within(await screen.findByRole('complementary', { name: 'Item details' }, SLOW))
    await user.click(await detail.findByRole('button', { name: 'Add an option' }, SLOW))
    const add = await dialog(/^add an option$/i)
    await user.type(add.getByLabelText('Option'), 'Induction 4-zone')
    await user.type(add.getByLabelText('Price (optional)'), '1,050')
    await user.type(add.getByLabelText('Web link (optional)'), 'shop.example/stove')
    expect(add.getByRole('button', { name: 'Add option' })).toBeDisabled()
    await user.clear(add.getByLabelText('Web link (optional)'))
    await user.type(add.getByLabelText('Web link (optional)'), 'https://shop.example/stove')
    await user.click(add.getByRole('button', { name: 'Add option' }))
    expect(await detail.findByText('Induction 4-zone', {}, SLOW)).toBeInTheDocument()
    expect(detail.getByText('$250 over budget')).toBeInTheDocument()
    expect(detail.getByRole('link', { name: 'Open link' })).toHaveAttribute('href', 'https://shop.example/stove')
  })

  it('adds a shared expense, then settles up', async () => {
    const user = await openAs('#/household/expenses')
    const balance = within(await screen.findByRole('region', { name: 'Balance' }, SLOW))
    expect(await balance.findByText('You owe Sam $163.50', {}, SLOW)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /add an expense/i }))
    const add = await dialog(/^add an expense$/i)
    await user.type(add.getByLabelText('What was it?'), 'Pizza')
    await user.type(add.getByLabelText('Amount'), '50')
    expect(add.getByText('Sam owes $25.')).toBeInTheDocument()
    await user.click(add.getByRole('radio', { name: /eating out/i }))
    await user.click(add.getByRole('button', { name: 'Add expense' }))
    expect(await balance.findByText('You owe Sam $138.50', {}, SLOW)).toBeInTheDocument()
    const row = (await screen.findByText('Pizza', {}, SLOW)).closest('li')!
    expect(within(row).getByText('You paid · split equally')).toBeInTheDocument()
    expect(within(row).getByText('you lent $25')).toBeInTheDocument()

    await user.click(balance.getByRole('button', { name: 'Settle up' }))
    const settle = await dialog(/^settle up$/i)
    expect(settle.getByRole('radio', { name: 'I paid Sam' })).toHaveAttribute('aria-checked', 'true')
    expect(settle.getByLabelText('Amount')).toHaveValue('138.50')
    await user.click(settle.getByRole('button', { name: 'Record payment' }))
    expect(await balance.findByText('You’re all square', {}, SLOW)).toBeInTheDocument()
    expect(screen.getByText(/You paid Sam \$138\.50/)).toBeInTheDocument()
  })

  it('records a custom split by percentage that the other person paid', async () => {
    const user = await openAs('#/household/expenses')
    await user.click(await screen.findByRole('button', { name: /add an expense/i }, SLOW))
    const add = await dialog(/^add an expense$/i)
    await user.type(add.getByLabelText('What was it?'), 'Taxi')
    await user.type(add.getByLabelText('Amount'), '80')
    await user.click(add.getByRole('radio', { name: 'Sam' }))
    await user.click(add.getByRole('radio', { name: 'Custom' }))
    await user.selectOptions(add.getByLabelText('Share as'), 'percent')
    await user.type(add.getByLabelText('Your share'), '25')
    expect(add.getByText('You owe $20.')).toBeInTheDocument()
    await user.click(add.getByRole('button', { name: 'Add expense' }))
    const row = (await screen.findByText('Taxi', {}, SLOW)).closest('li')!
    expect(within(row).getByText('Sam paid · your share $20')).toBeInTheDocument()
    expect(within(row).getByText('you owe $20')).toBeInTheDocument()
    expect(await screen.findByText('You owe Sam $183.50', {}, SLOW)).toBeInTheDocument()
  })

  it('shows the balance on Home and on the Household page', async () => {
    await openAs('#/')
    const card = within((await screen.findByRole('heading', { name: 'Expenses' }, SLOW)).closest('section')!)
    expect(await card.findByText('You owe Sam $163.50', {}, SLOW)).toBeInTheDocument()
  })

  it('breaks a month down by category', async () => {
    // The sample weekly shop is dated yesterday, so look at yesterday's month (today may be the 1st).
    const user = await openAs(`#/household/expenses?view=month&month=${addDaysISO(todayISO(), -1).slice(0, 7)}`)
    const view = within(await screen.findByRole('region', { name: /^spending in/i }, SLOW))
    expect(await view.findByText('Groceries', {}, SLOW)).toBeInTheDocument()
    await user.click(view.getByRole('radio', { name: 'Just my part' }))
    expect(view.getByText('your part')).toBeInTheDocument()
  })

  it('changes a monthly budget and shows spending against it', async () => {
    const month = todayISO().slice(0, 7)
    const user = await openAs(`#/household/budgets?month=${month}`)
    const view = within(await screen.findByRole('region', { name: /^budget for/i }, SLOW))
    expect(await view.findByRole('img', { name: /^overall: .* of \$2,000$/i }, SLOW)).toBeInTheDocument()
    expect(view.getByRole('img', { name: /^groceries: .* of \$600$/i })).toBeInTheDocument()

    await user.click(view.getByRole('button', { name: 'Edit budgets' }))
    const edit = await dialog(/^monthly budgets$/i)
    expect(edit.getByLabelText('Groceries')).toHaveValue('600')
    await user.clear(edit.getByLabelText('Groceries'))
    await user.type(edit.getByLabelText('Groceries'), '750')
    await user.type(edit.getByLabelText('Health'), 'abc')
    expect(edit.getByRole('button', { name: 'Save budgets' })).toBeDisabled()
    await user.clear(edit.getByLabelText('Health'))
    await user.type(edit.getByLabelText('Health'), '80')
    await user.click(edit.getByRole('button', { name: 'Save budgets' }))
    expect(await view.findByRole('img', { name: /^groceries: .* of \$750$/i }, SLOW)).toBeInTheDocument()
    expect(view.getByRole('img', { name: /^health: .* of \$80$/i })).toBeInTheDocument()

    // The earlier month keeps the budget it had.
    await user.click(view.getByRole('button', { name: 'Previous month' }))
    expect(await view.findByRole('img', { name: /^groceries: .* of \$600$/i }, SLOW)).toBeInTheDocument()
  })

  it('adds a savings goal and puts money in', async () => {
    const user = await openAs('#/household/budgets?view=goals')
    const goals = within(await screen.findByRole('region', { name: 'Savings goals' }, SLOW))
    expect(await goals.findByRole('button', { name: /wedding/i }, SLOW)).toBeInTheDocument()
    expect(goals.getByText('Reached')).toBeInTheDocument()

    await user.click(goals.getByRole('button', { name: 'New goal' }))
    const add = await dialog(/^new savings goal$/i)
    await user.type(add.getByLabelText('Name'), 'Honeymoon')
    await user.type(add.getByLabelText('Target'), '5000')
    await user.type(add.getByLabelText('Already saved (optional)'), '500')
    await user.click(add.getByRole('button', { name: 'Add goal' }))
    const card = await goals.findByRole('button', { name: /honeymoon/i }, SLOW)
    expect(within(card).getByText('$4,500 to go')).toBeInTheDocument()

    await user.click(card)
    const detail = await dialog(/^honeymoon$/i)
    await user.click(detail.getByRole('button', { name: 'Add money' }))
    const put = await dialog(/^add to honeymoon$/i)
    await user.click(put.getByRole('radio', { name: 'Sam' }))
    await user.type(put.getByLabelText('Amount'), '1500')
    await user.click(put.getByRole('button', { name: 'Add' }))
    expect(await detail.findByText('+$1,500', {}, SLOW)).toBeInTheDocument()
    expect(detail.getByText('$2,000')).toBeInTheDocument()
    expect(detail.getByText(/Sam/)).toBeInTheDocument()
  })

  it('shows budgets on the Household page', async () => {
    await openAs('#/household')
    const card = await screen.findByRole('link', { name: /^budgets monthly budgets/i }, SLOW)
    expect(await within(card).findByText(/this month/, {}, SLOW)).toBeInTheDocument()
  })

  it('imports rooms, items and options from Airtable CSVs', async () => {
    const user = await openAs('#/household/renovation')
    await user.click(await screen.findByRole('button', { name: 'Import from Airtable' }, SLOW))
    const d = await dialog(/^import from airtable$/i)
    const csv = (name: string, text: string) => new File([text], name, { type: 'text/csv' })
    await user.upload(d.getByLabelText('CSV files'), [
      csv('Rooms-Grid view.csv', 'Room,Products,Room Budget\nGarden,"Bench,Lights",900.00\n'),
      csv('Items-Grid view.csv', 'Item,Room,Products,Non-negotiable [Sam],Wishlist [Alex],Budget\nBench,Garden,Teak bench,Weatherproof,,300\nLights,Garden,,,Solar,120\n'),
      csv('Products-Grid view.csv', 'Product,Item,Price,URL\nTeak bench,Bench,349,https://shop.example/bench\n'),
    ])
    expect(await d.findByText('1 new room', {}, SLOW)).toBeInTheDocument()
    expect(d.getByText('2 items')).toBeInTheDocument()
    expect(d.getByText('2 sets of must-haves and nice-to-haves')).toBeInTheDocument()
    await user.click(d.getByRole('button', { name: 'Import' }))
    expect(await d.findByText(/Imported 1 room, 2 items and 1 options/, {}, SLOW)).toBeInTheDocument()
    await user.click(d.getByRole('button', { name: 'Done' }))

    const garden = within(await screen.findByRole('region', { name: 'Garden' }, SLOW))
    await user.click(garden.getByRole('button', { name: /^bench/i }))
    const detail = within(await screen.findByRole('complementary', { name: 'Item details' }, SLOW))
    expect(await detail.findByText('Teak bench', {}, SLOW)).toBeInTheDocument()
    expect(detail.getByText('$49 over budget')).toBeInTheDocument()
    expect(detail.getByText('Weatherproof')).toBeInTheDocument()
  })

  it('adds a milestone memory and shows it on the timeline and milestones', async () => {
    const user = await openAs('#/together/memories')
    await user.click(await screen.findByRole('button', { name: /add a memory/i }, SLOW))
    const d = await dialog(/^add a memory$/i)
    await user.type(d.getByLabelText('Title'), 'Got engaged')
    await user.click(d.getByRole('checkbox', { name: /milestone/i }))
    await user.click(d.getByRole('button', { name: 'Add memory' }))

    const detail = within(await screen.findByRole('complementary', { name: 'Memory details' }, SLOW))
    expect(await detail.findByRole('heading', { name: 'Got engaged' }, SLOW)).toBeInTheDocument()
    expect(detail.getByText('Milestone')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /got engaged/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^milestones/i }))
    expect(await screen.findByRole('button', { name: /got engaged/i }, SLOW)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /moved in together/i })).toBeInTheDocument()
  })

  it('shows memories from this day on Home', async () => {
    await openAs('#/')
    const card = within((await screen.findByRole('heading', { name: 'On this day' }, SLOW)).closest('section')!)
    expect(card.getByRole('link', { name: /a year ago today.*moved in together/i })).toBeInTheDocument()
  })

  it('shows the Memories card on Together', async () => {
    await openAs('#/together')
    const card = await screen.findByRole('link', { name: /memories/i }, SLOW)
    await waitFor(() => expect(card).toHaveTextContent('5 memories · 2 milestones'), SLOW)
  })
  it('sends old Explore and Plans addresses to their new place', async () => {
    await openAs('#/plans/tasks/open')
    await waitFor(() => expect(window.location.hash).toMatch(/^#\/household\/tasks\/open/), SLOW)
  })

  it('searches from the top of Watch and adds a result straight to the watchlist', async () => {
    const user = await openAs('#/movies/watchlist')
    await user.type(await screen.findByRole('searchbox', { name: 'Search movies and series' }, SLOW), 'parasite')
    const add = await screen.findByRole('button', { name: 'Add Parasite to the watchlist' }, SLOW)
    await user.click(add)
    expect(await screen.findByText('On watchlist', {}, SLOW)).toBeInTheDocument()
    // Clearing the search brings the watchlist back, now with the new title.
    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(await screen.findByRole('button', { name: /^Parasite, 2019\. Open details/ }, SLOW)).toBeInTheDocument()
  })
})
