import { afterEach, describe, expect, it, vi } from 'vitest'
import { normaliseLink, hostOf, ideaMeta, costLabel } from './dates'
import { compareWatchedDesc, daysAgoISO, formatDate, formatRuntime, laterWatch, relativeDay, todayISO, watchedLabel } from './format'
import { compareTiers } from './tiers'
import type { Tier } from './types'

describe('normaliseLink', () => {
  it('adds https:// to bare links', () => {
    expect(normaliseLink('example.com/menu')).toBe('https://example.com/menu')
    expect(normaliseLink('  www.example.com  ')).toBe('https://www.example.com/')
  })
  it('keeps http and https links', () => {
    expect(normaliseLink('http://example.com/a?b=1')).toBe('http://example.com/a?b=1')
    expect(normaliseLink('HTTPS://Example.com')).toBe('https://example.com/')
  })
  it('refuses anything that is not a web link', () => {
    for (const bad of [null, '', '   ', 'not a link', 'localhost', 'javascript:alert(1)', 'ftp://files.example.com', 'example .com']) {
      expect(normaliseLink(bad), String(bad)).toBeNull()
    }
  })
  it('shows a short host', () => {
    expect(hostOf('https://www.example.com/x')).toBe('example.com')
    expect(hostOf('nonsense')).toBe('nonsense')
  })
})

describe('date idea labels', () => {
  it('joins category, time and cost', () => {
    expect(ideaMeta({ category: 'Outdoors', duration: 'day', costLevel: 0 })).toBe('Outdoors · A whole day · Free')
    expect(ideaMeta({ category: null, duration: null, costLevel: 2 })).toBe('$$')
    expect(costLabel(null)).toBe('')
  })
})

describe('dates', () => {
  afterEach(() => vi.useRealTimers())

  it('uses the local day, not the UTC day, for today and n days ago', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 4, 23, 30)) // late evening, local time
    expect(todayISO()).toBe('2026-12-04')
    expect(daysAgoISO(1)).toBe('2026-12-03')
    expect(daysAgoISO(4)).toBe('2026-11-30')
    vi.setSystemTime(new Date(2026, 11, 4, 0, 15)) // just after midnight
    expect(todayISO()).toBe('2026-12-04')
  })

  it('formats plain dates on the right day in any time zone', () => {
    expect(formatDate('2026-12-04')).toBe(new Date(2026, 11, 4).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }))
    expect(formatDate(null)).toBe('')
    expect(formatDate('not a date')).toBe('')
  })

  it('describes recent days in words', () => {
    expect(relativeDay(todayISO())).toBe('today')
    expect(relativeDay(daysAgoISO(1))).toBe('yesterday')
    expect(relativeDay(daysAgoISO(3))).toBe('3 days ago')
    expect(relativeDay(daysAgoISO(30))).toBe(formatDate(daysAgoISO(30)))
  })

  it('sorts watch dates newest first, with unknown dates last', () => {
    const dates = ['2026-01-05', null, '2026-03-01', '2025-12-31']
    expect([...dates].sort(compareWatchedDesc)).toEqual(['2026-03-01', '2026-01-05', '2025-12-31', null])
    expect(laterWatch('2026-01-01', '2026-02-01')).toBe('2026-02-01')
    expect(laterWatch(null, '2020-01-01')).toBe('2020-01-01')
    expect(watchedLabel(null)).toBe('date not recorded')
  })

  it('formats runtimes', () => {
    expect(formatRuntime(125)).toBe('2h 05m')
    expect(formatRuntime(45)).toBe('45m')
    expect(formatRuntime(null)).toBe('')
  })
})

describe('compareTiers', () => {
  it('orders S to D with unrated last, keeping ties in place', () => {
    const rows: { id: number; tier: Tier | null | undefined }[] = [
      { id: 1, tier: 'B' },
      { id: 2, tier: undefined },
      { id: 3, tier: 'S' },
      { id: 4, tier: 'D' },
      { id: 5, tier: null },
      { id: 6, tier: 'A' },
      { id: 7, tier: 'C' },
    ]
    expect([...rows].sort((a, b) => compareTiers(a.tier, b.tier)).map((r) => r.id)).toEqual([3, 6, 1, 7, 4, 2, 5])
  })

})
