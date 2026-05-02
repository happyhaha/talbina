import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest'
import { setupTestUser, teardownTestUser, cleanupTestData, getTestUserId, sessionRepo, activityRepo, bookRepo } from './helpers'
import { createActivityUseCase } from '@/application/usecases/create-activity'
import { addSystemActivityUseCase } from '@/application/usecases/add-system-activity'
import { createBookUseCase } from '@/application/usecases/manage-book'
import { calculateTotalTime } from '@/domain/services/total-time-calculator'
import { calculateStreak } from '@/domain/services/streak-calculator'
import { SessionData } from '@/domain/types'
import { createReadingDetails } from '@/domain/entities/reading-details'

beforeAll(async () => { await setupTestUser() })
afterAll(async () => { await teardownTestUser() })
afterEach(async () => { await cleanupTestData() })

function makeStoppedSession(overrides: Partial<SessionData> & { userId: string; activityId: string }): SessionData {
  const now = new Date()
  return {
    id: crypto.randomUUID(),
    userId: overrides.userId,
    activityId: overrides.activityId,
    startedAt: overrides.startedAt ?? now,
    stoppedAt: overrides.stoppedAt ?? now,
    durationMs: overrides.durationMs ?? 60000,
    pausedAt: null,
    totalPausedMs: 0,
    date: overrides.date ?? now.toISOString().slice(0, 10),
    updatedAt: overrides.updatedAt ?? now,
  }
}

describe('Stats flow', () => {
  it('17. подсчёт общего времени через getByDateRange', async () => {
    const activity = await createActivityUseCase(activityRepo, { userId: getTestUserId(), name: 'Test', icon: '⏱' })
    const today = new Date().toISOString().slice(0, 10)

    await sessionRepo.save(makeStoppedSession({ userId: getTestUserId(), activityId: activity.id, durationMs: 60000, date: today }))
    await sessionRepo.save(makeStoppedSession({ userId: getTestUserId(), activityId: activity.id, durationMs: 120000, date: today }))
    await sessionRepo.save(makeStoppedSession({ userId: getTestUserId(), activityId: activity.id, durationMs: 30000, date: today }))

    const sessions = await sessionRepo.getByDateRange(getTestUserId(), today, today)
    expect(sessions).toHaveLength(3)
    expect(calculateTotalTime(sessions)).toBe(210000)
  })

  it('18. подсчёт streak через getByDateRange', async () => {
    const activity = await createActivityUseCase(activityRepo, { userId: getTestUserId(), name: 'Test', icon: '⏱' })

    const today = new Date()
    const dates = [
      new Date(today.getTime() - 6 * 86400000).toISOString().slice(0, 10),
      new Date(today.getTime() - 5 * 86400000).toISOString().slice(0, 10),
      new Date(today.getTime() - 4 * 86400000).toISOString().slice(0, 10),
      // skip day -3
      new Date(today.getTime() - 2 * 86400000).toISOString().slice(0, 10),
      new Date(today.getTime() - 1 * 86400000).toISOString().slice(0, 10),
      today.toISOString().slice(0, 10),
    ]

    for (const date of dates) {
      await sessionRepo.save(makeStoppedSession({ userId: getTestUserId(), activityId: activity.id, date }))
    }

    const from = dates[0]
    const to = dates[dates.length - 1]
    const sessions = await sessionRepo.getByDateRange(getTestUserId(), from, to)
    const streak = calculateStreak(sessions, to)

    expect(streak.currentStreak).toBe(3)
    expect(streak.longestStreak).toBe(3)
  })

  it('19. getByActivity — сессии конкретной активности', async () => {
    const activity1 = await createActivityUseCase(activityRepo, { userId: getTestUserId(), name: 'A1', icon: '1️⃣' })
    const activity2 = await createActivityUseCase(activityRepo, { userId: getTestUserId(), name: 'A2', icon: '2️⃣' })
    const today = new Date().toISOString().slice(0, 10)

    await sessionRepo.save(makeStoppedSession({ userId: getTestUserId(), activityId: activity1.id, date: today }))
    await sessionRepo.save(makeStoppedSession({ userId: getTestUserId(), activityId: activity1.id, date: today }))
    await sessionRepo.save(makeStoppedSession({ userId: getTestUserId(), activityId: activity2.id, date: today }))

    const a1Sessions = await sessionRepo.getByActivity(activity1.id, today, today)
    expect(a1Sessions).toHaveLength(2)

    const a2Sessions = await sessionRepo.getByActivity(activity2.id, today, today)
    expect(a2Sessions).toHaveLength(1)
  })

  it('20. getReadingDetailsByDateRange — чтение деталей за период', async () => {
    const activity = await addSystemActivityUseCase(activityRepo, getTestUserId(), 'Чтение')
    const book = await createBookUseCase(bookRepo, { userId: getTestUserId(), title: 'Book', totalPages: 300 })
    const today = new Date().toISOString().slice(0, 10)
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
    const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10)

    for (const date of [twoDaysAgo, yesterday, today]) {
      const session = makeStoppedSession({ userId: getTestUserId(), activityId: activity.id, date })
      await sessionRepo.save(session)
      await sessionRepo.saveReadingDetails(createReadingDetails({
        sessionId: session.id,
        bookId: book.id,
        startPage: 10,
        endPage: 30,
        comment: null,
      }))
    }

    const details = await sessionRepo.getReadingDetailsByDateRange(getTestUserId(), yesterday, today)
    expect(details).toHaveLength(2)
  })

  it('21. граничные даты в getByDateRange', async () => {
    const activity = await createActivityUseCase(activityRepo, { userId: getTestUserId(), name: 'Test', icon: '⏱' })

    await sessionRepo.save(makeStoppedSession({ userId: getTestUserId(), activityId: activity.id, date: '2026-03-09' }))
    await sessionRepo.save(makeStoppedSession({ userId: getTestUserId(), activityId: activity.id, date: '2026-03-10' }))
    await sessionRepo.save(makeStoppedSession({ userId: getTestUserId(), activityId: activity.id, date: '2026-03-15' }))
    await sessionRepo.save(makeStoppedSession({ userId: getTestUserId(), activityId: activity.id, date: '2026-03-16' }))

    const sessions = await sessionRepo.getByDateRange(getTestUserId(), '2026-03-10', '2026-03-15')
    expect(sessions).toHaveLength(2)
    expect(sessions.every(s => s.date >= '2026-03-10' && s.date <= '2026-03-15')).toBe(true)
  })
})
