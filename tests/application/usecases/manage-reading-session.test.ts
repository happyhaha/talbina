import { describe, it, expect, vi } from 'vitest'
import { addReadingSession, editReadingSession, deleteReadingSession } from '@/application/usecases/manage-reading-session'
import { SessionRepository } from '@/application/ports/session-repository'
import { SessionData } from '@/domain/types'

function mockSessionRepo(): SessionRepository {
  return {
    getActive: vi.fn(),
    getById: vi.fn(),
    getByDateRange: vi.fn(),
    getByActivity: vi.fn(),
    save: vi.fn().mockResolvedValue(undefined),
    saveReadingDetails: vi.fn().mockResolvedValue(undefined),
    getReadingDetails: vi.fn(),
    getReadingDetailsByDateRange: vi.fn(),
    delete: vi.fn().mockResolvedValue(undefined),
  }
}

function stoppedSession(): SessionData {
  return { id: 'session-1', userId: 'user-1', activityId: 'act-1', startedAt: new Date('2026-09-07T06:00:00Z'), stoppedAt: new Date('2026-09-07T08:00:00Z'), durationMs: 2 * 3600000, pausedAt: null, totalPausedMs: 0, date: '2026-09-07', updatedAt: new Date('2026-09-07T08:00:00Z') }
}

describe('addReadingSession', () => {
  it('creates session and reading details', async () => {
    const repo = mockSessionRepo()
    const session = await addReadingSession(repo, {
      userId: 'user-1', activityId: 'act-1', bookId: 'book-1',
      date: '2026-09-06', durationMs: 40 * 60000,
      startPage: 145, endPage: 173, comment: null,
    })
    expect(session.date).toBe('2026-09-06')
    expect(session.durationMs).toBe(40 * 60000)
    expect(repo.save).toHaveBeenCalledOnce()
    expect(repo.saveReadingDetails).toHaveBeenCalledOnce()
    const details = vi.mocked(repo.saveReadingDetails).mock.calls[0][0]
    expect(details.sessionId).toBe(session.id)
    expect(details.bookId).toBe('book-1')
    expect(details.startPage).toBe(145)
    expect(details.endPage).toBe(173)
  })

  it('rejects endPage below startPage', async () => {
    const repo = mockSessionRepo()
    await expect(addReadingSession(repo, {
      userId: 'u', activityId: 'a', bookId: 'b',
      date: '2026-09-06', durationMs: 60000, startPage: 200, endPage: 100, comment: null,
    })).rejects.toThrow('Конечная страница не может быть меньше начальной')
  })
})

describe('editReadingSession', () => {
  it('updates duration and re-saves details, keeps startedAt', async () => {
    const repo = mockSessionRepo()
    vi.mocked(repo.getById).mockResolvedValue(stoppedSession())
    await editReadingSession(repo, {
      sessionId: 'session-1', bookId: 'book-1',
      durationMs: 40 * 60000, startPage: 145, endPage: 173, comment: 'ок',
    })
    const saved = vi.mocked(repo.save).mock.calls[0][0]
    expect(saved.durationMs).toBe(40 * 60000)
    expect(saved.startedAt).toEqual(new Date('2026-09-07T06:00:00Z'))
    expect(repo.saveReadingDetails).toHaveBeenCalledOnce()
  })

  it('moves session when date given', async () => {
    const repo = mockSessionRepo()
    vi.mocked(repo.getById).mockResolvedValue(stoppedSession())
    await editReadingSession(repo, {
      sessionId: 'session-1', bookId: 'book-1', date: '2026-08-20',
      durationMs: 25 * 60000, startPage: 10, endPage: 30, comment: null,
    })
    const saved = vi.mocked(repo.save).mock.calls[0][0]
    expect(saved.date).toBe('2026-08-20')
    expect(saved.startedAt).toEqual(new Date('2026-08-20T12:00:00.000Z'))
  })

  it('throws when session missing', async () => {
    const repo = mockSessionRepo()
    vi.mocked(repo.getById).mockResolvedValue(null)
    await expect(editReadingSession(repo, {
      sessionId: 'nope', bookId: 'b', durationMs: 60000, startPage: 1, endPage: 2, comment: null,
    })).rejects.toThrow('Сессия не найдена')
  })
})

describe('deleteReadingSession', () => {
  it('delegates to repo.delete', async () => {
    const repo = mockSessionRepo()
    await deleteReadingSession(repo, 'session-1')
    expect(repo.delete).toHaveBeenCalledWith('session-1')
  })
})
