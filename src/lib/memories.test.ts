import { describe, expect, it } from 'vitest'
import { anniversaryYears, compareMemories, groupByYear, onThisDay, sinceLabel, yearsAgoLabel } from './memories'
import type { Memory } from './types'

const mem = (p: Partial<Memory>): Memory => ({
  id: p.title ?? 'x',
  title: 'x',
  happenedOn: null,
  note: null,
  photos: [],
  milestone: false,
  link: null,
  addedBy: null,
  createdAt: '2026-01-01T00:00:00Z',
  ...p,
})

describe('memories', () => {
  it('sorts newest first, undated last', () => {
    const list = [mem({ title: 'undated' }), mem({ title: 'old', happenedOn: '2020-05-01' }), mem({ title: 'new', happenedOn: '2026-05-01' })]
    expect([...list].sort(compareMemories).map((m) => m.title)).toEqual(['new', 'old', 'undated'])
  })

  it('groups by year with undated at the end', () => {
    const groups = groupByYear([mem({ title: 'a', happenedOn: '2025-02-01' }), mem({ title: 'b' }), mem({ title: 'c', happenedOn: '2026-03-01' }), mem({ title: 'd', happenedOn: '2026-01-01' })])
    expect(groups.map((g) => [g.label, g.items.map((m) => m.title)])).toEqual([
      ['2026', ['c', 'd']],
      ['2025', ['a']],
      ['Date not recorded', ['b']],
    ])
  })

  it('finds anniversaries, with 29 February on the 28th in other years', () => {
    expect(anniversaryYears('2024-03-10', '2027-03-10')).toBe(3)
    expect(anniversaryYears('2027-03-10', '2027-03-10')).toBeNull()
    expect(anniversaryYears('2024-03-10', '2027-03-11')).toBeNull()
    expect(anniversaryYears('2024-02-29', '2027-02-28')).toBe(3)
    expect(anniversaryYears('2024-02-29', '2028-02-28')).toBeNull()
    expect(anniversaryYears('2024-02-29', '2028-02-29')).toBe(4)
  })

  it('lists on-this-day memories, milestones first', () => {
    const list = onThisDay(
      [mem({ title: 'trip', happenedOn: '2020-12-14' }), mem({ title: 'moved in', happenedOn: '2025-12-14', milestone: true }), mem({ title: 'other', happenedOn: '2025-12-13' })],
      '2026-12-14',
    )
    expect(list.map((x) => [x.memory.title, x.years])).toEqual([
      ['moved in', 1],
      ['trip', 6],
    ])
    expect(yearsAgoLabel(1)).toBe('A year ago today')
    expect(yearsAgoLabel(6)).toBe('6 years ago today')
  })

  it('says how long ago', () => {
    expect(sinceLabel('2026-12-14', '2026-12-14')).toBe('Today')
    expect(sinceLabel('2026-12-04', '2026-12-14')).toBe('10 days ago')
    expect(sinceLabel('2026-07-20', '2026-12-14')).toBe('4 months ago')
    expect(sinceLabel('2025-12-15', '2026-12-14')).toBe('11 months ago')
    expect(sinceLabel('2025-12-14', '2026-12-14')).toBe('A year ago')
    expect(sinceLabel('2023-01-01', '2026-12-14')).toBe('3 years ago')
  })
})
