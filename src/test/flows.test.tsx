// End-to-end-ish flows against the local demo backend (tests run with `--mode demo`).
import { afterEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { DEMO_MODE } from '../lib/config'
import { backend } from '../data/backend'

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
})
