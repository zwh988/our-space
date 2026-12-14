import { describe, expect, it } from 'vitest'
import { dayHeading, eventRepeatLabel, eventsByDay, monthGrid, nextOccurrence, occurrencesBetween, reminderLabel, shiftMonth, timeLabel } from './calendar'
import type { CalendarEvent } from './types'

const ev = (p: Partial<CalendarEvent>): CalendarEvent => ({
  id: p.title ?? 'e',
  title: 'Event',
  notes: null,
  location: null,
  startsOn: '2027-01-14',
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
  addedBy: null,
  createdAt: '2026-12-01T00:00:00Z',
  ...p,
})
const starts = (e: CalendarEvent, from: string, to: string) => occurrencesBetween(e, from, to).map((o) => o.start)

describe('occurrences', () => {
  it('shows a one-off event only in ranges it overlaps', () => {
    expect(starts(ev({}), '2027-01-01', '2027-01-31')).toEqual(['2027-01-14'])
    expect(starts(ev({}), '2027-02-01', '2027-02-28')).toEqual([])
  })
  it('includes a multi-day event that started before the range', () => {
    const trip = ev({ startsOn: '2027-01-30', endsOn: '2027-02-02' })
    expect(occurrencesBetween(trip, '2027-02-01', '2027-02-28')).toEqual([{ event: trip, start: '2027-01-30', end: '2027-02-02' }])
  })
  it('repeats every 2 weeks', () => {
    expect(starts(ev({ repeatUnit: 'week', repeatEvery: 2 }), '2027-01-01', '2027-02-28')).toEqual(['2027-01-14', '2027-01-28', '2027-02-11', '2027-02-25'])
  })
  it('keeps the day of the month, clamped in short months', () => {
    expect(starts(ev({ startsOn: '2027-01-31', repeatUnit: 'month' }), '2027-01-01', '2027-04-30')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'])
  })
  it('finds a birthday decades after it started, on 28 Feb in non-leap years', () => {
    const bday = ev({ startsOn: '1996-02-29', repeatUnit: 'year' })
    expect(starts(bday, '2027-01-01', '2027-12-31')).toEqual(['2027-02-28'])
    expect(starts(bday, '2028-01-01', '2028-12-31')).toEqual(['2028-02-29'])
  })
  it('never shows anything before the event starts or after the repeat ends', () => {
    const e = ev({ startsOn: '2027-01-14', repeatUnit: 'week', repeatUntil: '2027-01-28' })
    expect(starts(e, '2026-12-01', '2027-03-31')).toEqual(['2027-01-14', '2027-01-21', '2027-01-28'])
  })
  it('skips ahead without missing the first occurrence in range', () => {
    const e = ev({ startsOn: '2020-03-31', repeatUnit: 'month' })
    expect(starts(e, '2027-02-01', '2027-03-31')).toEqual(['2027-02-28', '2027-03-31'])
  })
  it('finds the next occurrence', () => {
    expect(nextOccurrence(ev({ startsOn: '2026-01-10', repeatUnit: 'year' }), '2027-01-11')?.start).toBe('2028-01-10')
    expect(nextOccurrence(ev({ startsOn: '2026-01-10', repeatUnit: 'week', repeatUntil: '2026-02-01' }), '2027-01-11')).toBeNull()
  })
})

describe('days and the month grid', () => {
  it('puts multi-day events on every day, all-day events first', () => {
    const trip = ev({ title: 'Trip', startsOn: '2027-01-13', endsOn: '2027-01-15' })
    const dinner = ev({ title: 'Dinner', startsOn: '2027-01-14', startTime: '19:00' })
    const lunch = ev({ title: 'Lunch', startsOn: '2027-01-14', startTime: '12:30' })
    const days = eventsByDay([dinner, trip, lunch], '2027-01-01', '2027-01-31')
    expect([...days.keys()].sort()).toEqual(['2027-01-13', '2027-01-14', '2027-01-15'])
    expect(days.get('2027-01-14')!.map((o) => o.event.title)).toEqual(['Trip', 'Lunch', 'Dinner'])
  })
  it('builds Monday-first whole weeks', () => {
    const dec = monthGrid('2026-12') // 1 Dec 2026 is a Tuesday
    expect(dec[0]).toBe('2026-11-30')
    expect(dec.length % 7).toBe(0)
    expect(dec.at(-1)).toBe('2027-01-03')
    const feb = monthGrid('2027-02') // starts on a Monday, 28 days
    expect(feb[0]).toBe('2027-02-01')
    expect(feb).toHaveLength(28)
  })
  it('moves between months', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
  })
})

describe('labels', () => {
  it('labels times', () => {
    const one = (p: Partial<CalendarEvent>) => {
      const e = ev(p)
      return occurrencesBetween(e, '2027-01-01', '2027-12-31')[0]
    }
    expect(timeLabel(one({}))).toBe('All day')
    expect(timeLabel(one({ startTime: '19:30' }))).toBe('19:30')
    expect(timeLabel(one({ startTime: '19:30', endTime: '22:00' }))).toBe('19:30–22:00')
    const trip = one({ startsOn: '2027-01-13', endsOn: '2027-01-15', endTime: null })
    expect(timeLabel(trip, '2027-01-14')).toBe('Day 2 of 3')
    const overnight = one({ startsOn: '2027-01-13', endsOn: '2027-01-14', startTime: '22:00', endTime: '02:00' })
    expect(timeLabel(overnight, '2027-01-14')).toBe('Until 02:00')
  })
  it('labels repeats and days', () => {
    expect(eventRepeatLabel(ev({}))).toBe('')
    expect(eventRepeatLabel(ev({ repeatUnit: 'week', repeatEvery: 2 }))).toBe('Every 2 weeks')
    expect(eventRepeatLabel(ev({ repeatUnit: 'year' }))).toBe('Every year')
    expect(dayHeading('2027-01-14', '2027-01-14')).toBe('Today')
    expect(dayHeading('2027-01-15', '2027-01-14')).toBe('Tomorrow')
    expect(dayHeading('2027-01-13', '2027-01-14')).toBe('Yesterday')
  })
})

describe('reminderLabel', () => {
  it('describes timed and all-day reminders', () => {
    expect(reminderLabel({ reminderMinutes: 60, startTime: '19:00' })).toBe('1 hour before')
    expect(reminderLabel({ reminderMinutes: 0, startTime: '19:00' })).toBe('When it starts')
    expect(reminderLabel({ reminderMinutes: 1440, startTime: null })).toBe('The morning before')
    expect(reminderLabel({ reminderMinutes: 60, startTime: null })).toBe('The morning of')
    expect(reminderLabel({ reminderMinutes: null, startTime: '19:00' })).toBeNull()
  })
})
