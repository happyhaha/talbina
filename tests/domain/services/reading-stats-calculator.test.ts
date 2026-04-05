import { describe, it, expect } from 'vitest'
import { calculateReadingStats } from '@/domain/services/reading-stats-calculator'
import { SessionData, ReadingDetailsData, BookData } from '@/domain/types'

function makeReadingSession(durationMs: number, startPage: number, endPage: number, bookId: string): { session: SessionData; details: ReadingDetailsData } {
  const sessionId = crypto.randomUUID()
  return {
    session: { id: sessionId, userId: 'user-1', activityId: 'reading-act', startedAt: new Date(), stoppedAt: new Date(), durationMs, date: '2026-04-05' },
    details: { sessionId, bookId, startPage, endPage, comment: null },
  }
}

function makeBook(id: string, status: 'reading' | 'finished'): BookData {
  return { id, userId: 'user-1', title: 'Test', author: null, totalPages: null, status, createdAt: new Date(), finishedAt: status === 'finished' ? new Date() : null }
}

describe('ReadingStatsCalculator', () => {
  it('calculates reading statistics', () => {
    const s1 = makeReadingSession(3600000, 1, 30, 'book-1')
    const s2 = makeReadingSession(1800000, 30, 50, 'book-1')
    const books = [makeBook('book-1', 'reading'), makeBook('book-2', 'finished')]
    const result = calculateReadingStats([s1.session, s2.session], [s1.details, s2.details], books)
    expect(result.totalTimeMs).toBe(5400000)
    expect(result.totalPages).toBe(49)
    expect(result.booksInProgress).toBe(1)
    expect(result.booksFinished).toBe(1)
    expect(result.avgPagesPerSession).toBe(24.5)
  })

  it('returns zeros for empty data', () => {
    const result = calculateReadingStats([], [], [])
    expect(result.totalTimeMs).toBe(0)
    expect(result.totalPages).toBe(0)
    expect(result.avgPagesPerSession).toBe(0)
  })
})
