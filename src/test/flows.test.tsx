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
    const user = await openAs('#/explore/food/to-try')
    await user.click(await screen.findByRole('button', { name: /add a place/i }, SLOW))
    const d = await dialog(/add a place/i)
    await user.type(d.getByLabelText('Name'), 'Test Diner')
    await user.click(d.getByRole('button', { name: 'Save to To try' }))
    expect(await screen.findByRole('button', { name: /test diner/i }, SLOW)).toBeInTheDocument()
  })

  it('adds a date idea, marks it done and rates it', async () => {
    const user = await openAs('#/explore/dates/jar')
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
    const user = await openAs('#/plans/tasks/open')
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
    expect(window.location.hash).toMatch(/^#\/plans\/tasks\/done/)

    // Reopen it from the detail: back to Open, still due today.
    await user.click(detail.getByRole('button', { name: 'Reopen' }))
    expect(await screen.findByRole('checkbox', { name: 'Tick off “Descale the kettle”' }, SLOW)).not.toBeChecked()
    expect(window.location.hash).toMatch(/^#\/plans\/tasks\/open/)
    expect(detail.getByText(/due today/i)).toBeInTheDocument()
  })

  it('ticks off a repeating task: it moves to its next date and can be undone', async () => {
    const user = await openAs('#/plans/tasks/open')
    // The sample "Put the bins out" is weekly and due today.
    await user.click(await screen.findByRole('button', { name: /put the bins out/i }, SLOW))
    const detail = within(await screen.findByRole('complementary', { name: 'Task details' }, SLOW))
    expect(await detail.findByText(/due today/i, {}, SLOW)).toBeInTheDocument()
    await user.click(detail.getByRole('button', { name: 'Done for this time' }))
    // Weekly, so it's now due a week from today and the tick is in its history.
    await waitFor(() => expect(detail.queryByText(/due today/i)).not.toBeInTheDocument(), SLOW)
    expect(detail.getByText(dueLabel(addDaysISO(todayISO(), 7), todayISO()))).toBeInTheDocument()
    expect(detail.getAllByText(/^by you/)).toHaveLength(2) // last week's sample tick + this one
    expect(window.location.hash).toMatch(/^#\/plans\/tasks\/open/)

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
    const user = await openAs('#/plans/calendar')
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
    const user = await openAs('#/explore/dates/jar')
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
    await waitFor(() => expect(window.location.hash).toMatch(/^#\/explore\/dates\/done/), SLOW)
    expect(await detail.findByText(formatDate(addDaysISO(todayISO(), -2)), {}, SLOW)).toBeInTheDocument()
  })

  it('shows what is coming up on Home', async () => {
    await openAs('#/')
    const card = within((await screen.findByRole('heading', { name: 'Coming up' }, SLOW)).closest('section')!)
    expect(card.getByRole('link', { name: /dinner at mia & tom/i })).toBeInTheDocument()
  })
})
