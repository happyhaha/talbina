import { describe, it, expect } from 'vitest'
import { formatLocalDate, parseLocalDate } from './local-date'

describe('local-date helpers', () => {
  it('formats local calendar date with zero padding regardless of UTC offset', () => {
    const localLateNight = new Date(2026, 3, 1, 0, 15, 0) // 1 April 2026 00:15 local
    expect(formatLocalDate(localLateNight)).toBe('2026-04-01')

    const dec31 = new Date(2026, 11, 31, 23, 59, 59)
    expect(formatLocalDate(dec31)).toBe('2026-12-31')
  })

  it('parses YYYY-MM-DD into local midnight preserving year/month/day/weekday', () => {
    const parsed = parseLocalDate('2026-04-01')
    expect(parsed.getFullYear()).toBe(2026)
    expect(parsed.getMonth()).toBe(3)
    expect(parsed.getDate()).toBe(1)
    expect(parsed.getHours()).toBe(0)
    expect(parsed.getMinutes()).toBe(0)
  })
})
