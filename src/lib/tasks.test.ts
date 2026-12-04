import { describe, expect, it } from 'vitest'
import { addDaysISO, addMonthsISO, localDayOf, compareByDue, daysBetween, dueGroup, dueLabel, matchesFor, nextDue, repeatLabel } from './tasks'
import type { RepeatUnit } from './types'
import cases from './nextDueCases.json'

describe('nextDue', () => {
  // The same cases run against the database's task_next_due() in `npm run test:db`.
  for (const c of cases) {
    it(c.name, () => {
      expect(nextDue(c.due, c.anchor, c.unit as RepeatUnit, c.every, c.today)).toBe(c.next)
    })
  }
  it('always moves forward, even far in the past', () => {
    expect(nextDue('2020-01-01', null, 'day', 1, '2026-12-05')).toBe('2026-12-06')
  })
})

describe('task date helpers', () => {
  it('adds days across months and years', () => {
    expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDaysISO('2027-03-01', -1)).toBe('2027-02-28')
    expect(addDaysISO('2028-03-01', -1)).toBe('2028-02-29')
  })
  it('adds months, clamping to the month end', () => {
    expect(addMonthsISO('2027-01-31', 1)).toBe('2027-02-28')
    expect(addMonthsISO('2026-11-30', 3)).toBe('2027-02-28')
    expect(addMonthsISO('2026-12-15', 12)).toBe('2027-12-15')
  })
  it('uses the local day of a timestamp, not the UTC one', () => {
    const lateEvening = new Date(2026, 10, 30, 23, 30) // 30 Nov, 23:30 local
    expect(localDayOf(lateEvening.toISOString())).toBe('2026-11-30')
    const earlyMorning = new Date(2026, 11, 1, 0, 30) // 1 Dec, 00:30 local
    expect(localDayOf(earlyMorning.toISOString())).toBe('2026-12-01')
  })
  it('counts days between dates (no DST drift)', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
    expect(daysBetween('2026-12-05', '2026-12-01')).toBe(-4)
  })
})

describe('due groups and labels', () => {
  const today = '2026-12-05'
  it('groups by due date', () => {
    expect(dueGroup('2026-12-04', today)).toBe('overdue')
    expect(dueGroup(today, today)).toBe('today')
    expect(dueGroup('2026-12-06', today)).toBe('soon')
    expect(dueGroup('2026-12-12', today)).toBe('soon')
    expect(dueGroup('2026-12-13', today)).toBe('later')
    expect(dueGroup(null, today)).toBe('none')
  })
  it('labels due dates', () => {
    expect(dueLabel(null, today)).toBe('No due date')
    expect(dueLabel(today, today)).toBe('Due today')
    expect(dueLabel('2026-12-06', today)).toBe('Due tomorrow')
    expect(dueLabel('2026-12-04', today)).toBe('Overdue · yesterday')
    expect(dueLabel('2026-12-01', today)).toMatch(/^Overdue · /)
    expect(dueLabel('2026-12-09', today)).toMatch(/^Due [A-Z][a-z]+day$/)
    expect(dueLabel('2027-01-20', today)).toMatch(/2027/)
  })
  it('labels repeats', () => {
    expect(repeatLabel(null, 1)).toBe('')
    expect(repeatLabel('week', 1)).toBe('Every week')
    expect(repeatLabel('day', 3)).toBe('Every 3 days')
    expect(repeatLabel('year', 2)).toBe('Every 2 years')
  })
})

describe('task sorting and filters', () => {
  it('puts the soonest first and undated tasks last', () => {
    const t = (dueOn: string | null, createdAt: string) => ({ dueOn, createdAt })
    const list = [t(null, '1'), t('2026-12-09', '2'), t('2026-12-01', '3'), t('2026-12-09', '1')]
    expect(list.sort(compareByDue)).toEqual([t('2026-12-01', '3'), t('2026-12-09', '1'), t('2026-12-09', '2'), t(null, '1')])
  })
  it('filters by who it is for', () => {
    const me = 'me'
    const either = { forUser: null }
    const mine = { forUser: 'me' }
    const theirs = { forUser: 'partner' }
    expect([either, mine, theirs].filter((t) => matchesFor(t, 'mine', me))).toEqual([either, mine])
    expect([either, mine, theirs].filter((t) => matchesFor(t, 'partner', me))).toEqual([theirs])
    expect([either, mine, theirs].filter((t) => matchesFor(t, 'either', me))).toEqual([either])
    expect([either, mine, theirs].filter((t) => matchesFor(t, '', me))).toHaveLength(3)
  })
})
