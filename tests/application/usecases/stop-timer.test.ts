import { describe, it, expect, vi } from 'vitest'
import { stopTimer } from '@/application/usecases/stop-timer'
import { SessionRepository } from '@/application/ports/session-repository'
import { SessionData } from '@/domain/types'

function makeActiveSession(): SessionData {
  return { id: 'session-1', userId: 'user-1', activityId: 'act-1', startedAt: new Date('2026-04-05T10:00:00Z'), stoppedAt: null, durationMs: null, pausedAt: null, totalPausedMs: 0, date: '2026-04-05', updatedAt: new Date('2026-04-05T10:00:00Z') }
}

function mockSessionRepo(activeSession: SessionData | null = null): SessionRepository {
  return {
    getActive: vi.fn().mockResolvedValue(activeSession),
    save: vi.fn().mockResolvedValue(undefined),
    getById: vi.fn(),
    getByDateRange: vi.fn(),
    getByActivity: vi.fn(),
    saveReadingDetails: vi.fn().mockResolvedValue(undefined),
    getReadingDetails: vi.fn(),
    getReadingDetailsByDateRange: vi.fn(),
    delete: vi.fn().mockResolvedValue(undefined),
  }
}

describe('StopTimer', () => {
  it('stops the active session', async () => {
    const repo = mockSessionRepo(makeActiveSession())
    const result = await stopTimer(repo, { userId: 'user-1' })
    expect(result.stoppedAt).not.toBeNull()
    expect(result.durationMs).not.toBeNull()
    expect(repo.save).toHaveBeenCalledOnce()
  })

  it('throws if no active session', async () => {
    const repo = mockSessionRepo(null)
    await expect(stopTimer(repo, { userId: 'user-1' })).rejects.toThrow('нет активной сессии')
  })

  it('saves reading details when provided', async () => {
    const repo = mockSessionRepo(makeActiveSession())
    vi.mocked(repo.getReadingDetails).mockResolvedValue({ sessionId: 'session-1', bookId: 'book-1', startPage: 50, endPage: null, comment: null })
    await stopTimer(repo, { userId: 'user-1', readingDetails: { bookId: 'book-1', endPage: 80, comment: 'Хорошо' } })
    expect(repo.saveReadingDetails).toHaveBeenCalledOnce()
  })
})
