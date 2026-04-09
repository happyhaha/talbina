import { describe, it, expect, vi } from 'vitest'
import { startTimer } from '@/application/usecases/start-timer'
import { SessionRepository } from '@/application/ports/session-repository'

function mockSessionRepo(activeSession: null | object = null): SessionRepository {
  return {
    getActive: vi.fn().mockResolvedValue(activeSession),
    save: vi.fn().mockResolvedValue(undefined),
    getById: vi.fn(),
    getByDateRange: vi.fn(),
    getByActivity: vi.fn(),
    saveReadingDetails: vi.fn(),
    getReadingDetails: vi.fn(),
    getReadingDetailsByDateRange: vi.fn(),
    delete: vi.fn().mockResolvedValue(undefined),
  }
}

describe('StartTimer', () => {
  it('creates a new session', async () => {
    const repo = mockSessionRepo()
    const result = await startTimer(repo, { userId: 'user-1', activityId: 'act-1' })
    expect(result.activityId).toBe('act-1')
    expect(result.stoppedAt).toBeNull()
    expect(result.pausedAt).toBeNull()
    expect(result.totalPausedMs).toBe(0)
    expect(repo.save).toHaveBeenCalledOnce()
  })

  it('throws if a session is already active', async () => {
    const repo = mockSessionRepo({ id: 'existing' })
    await expect(startTimer(repo, { userId: 'user-1', activityId: 'act-1' })).rejects.toThrow('уже есть активная сессия')
  })
})
