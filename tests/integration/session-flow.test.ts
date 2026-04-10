import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest'
import { setupTestUser, teardownTestUser, cleanupTestData, getTestUserId, sessionRepo, activityRepo, bookRepo } from './helpers'
import { startTimer } from '@/application/usecases/start-timer'
import { stopTimer } from '@/application/usecases/stop-timer'
import { pauseSession, resumeSession } from '@/domain/entities/session'
import { createReadingDetails } from '@/domain/entities/reading-details'
import { addSystemActivityUseCase } from '@/application/usecases/add-system-activity'
import { createBookUseCase } from '@/application/usecases/manage-book'

beforeAll(async () => { await setupTestUser() })
afterAll(async () => { await teardownTestUser() })
afterEach(async () => { await cleanupTestData() })

describe('Session flow', () => {
  async function createReadingActivity() {
    return addSystemActivityUseCase(activityRepo, getTestUserId(), 'Чтение')
  }

  async function createTestBook() {
    return createBookUseCase(bookRepo, {
      userId: getTestUserId(),
      title: 'Тестовая книга',
      author: 'Автор',
      totalPages: 300,
      initialPage: 0,
    })
  }

  it('1. старт → стоп → duration правильный', async () => {
    const activity = await createReadingActivity()
    const session = await startTimer(sessionRepo, { userId: getTestUserId(), activityId: activity.id })
    await stopTimer(sessionRepo, { userId: getTestUserId() })

    const fromDb = await sessionRepo.getById(session.id)
    expect(fromDb).not.toBeNull()
    expect(fromDb!.stoppedAt).not.toBeNull()
    expect(fromDb!.durationMs).toBeGreaterThan(0)
    expect(fromDb!.date).toBe(new Date().toISOString().slice(0, 10))
  })

  it('2. короткая сессия — удаление с reading_details', async () => {
    const activity = await createReadingActivity()
    const book = await createTestBook()

    const session = await startTimer(sessionRepo, { userId: getTestUserId(), activityId: activity.id })
    await sessionRepo.saveReadingDetails(createReadingDetails({
      sessionId: session.id,
      bookId: book.id,
      startPage: 10,
      endPage: null,
      comment: null,
    }))
    await stopTimer(sessionRepo, { userId: getTestUserId() })

    const detailsBefore = await sessionRepo.getReadingDetails(session.id)
    expect(detailsBefore).not.toBeNull()

    // Это поймает баг с FK без CASCADE
    await sessionRepo.delete(session.id)

    const fromDb = await sessionRepo.getById(session.id)
    expect(fromDb).toBeNull()
    const detailsAfter = await sessionRepo.getReadingDetails(session.id)
    expect(detailsAfter).toBeNull()
  })

  it('3. пауза → резюм → стоп', async () => {
    const activity = await createReadingActivity()
    const session = await startTimer(sessionRepo, { userId: getTestUserId(), activityId: activity.id })

    const paused = pauseSession(session)
    await sessionRepo.save(paused)

    await new Promise(r => setTimeout(r, 50))

    const fromDbPaused = await sessionRepo.getActive(getTestUserId())
    expect(fromDbPaused!.pausedAt).not.toBeNull()
    const resumed = resumeSession(fromDbPaused!)
    await sessionRepo.save(resumed)

    await stopTimer(sessionRepo, { userId: getTestUserId() })

    const fromDb = await sessionRepo.getById(session.id)
    expect(fromDb!.pausedAt).toBeNull()
    expect(fromDb!.totalPausedMs).toBeGreaterThan(0)
    expect(fromDb!.durationMs).not.toBeNull()
    const wallTime = fromDb!.stoppedAt!.getTime() - fromDb!.startedAt.getTime()
    expect(fromDb!.durationMs!).toBeLessThan(wallTime)
  })

  it('4. стоп во время паузы', async () => {
    const activity = await createReadingActivity()
    const session = await startTimer(sessionRepo, { userId: getTestUserId(), activityId: activity.id })

    const paused = pauseSession(session)
    await sessionRepo.save(paused)

    await new Promise(r => setTimeout(r, 50))

    await stopTimer(sessionRepo, { userId: getTestUserId() })

    const fromDb = await sessionRepo.getById(session.id)
    expect(fromDb!.pausedAt).toBeNull()
    expect(fromDb!.totalPausedMs).toBeGreaterThan(0)
    expect(fromDb!.durationMs).not.toBeNull()
  })

  it('5. старт при активной сессии — ошибка', async () => {
    const activity = await createReadingActivity()
    await startTimer(sessionRepo, { userId: getTestUserId(), activityId: activity.id })

    await expect(
      startTimer(sessionRepo, { userId: getTestUserId(), activityId: activity.id })
    ).rejects.toThrow('уже есть активная сессия')
  })

  it('6. reading details: startPage при старте, endPage при стопе', async () => {
    const activity = await createReadingActivity()
    const book = await createTestBook()

    const session = await startTimer(sessionRepo, { userId: getTestUserId(), activityId: activity.id })
    await sessionRepo.saveReadingDetails(createReadingDetails({
      sessionId: session.id,
      bookId: book.id,
      startPage: 50,
      endPage: null,
      comment: null,
    }))

    await stopTimer(sessionRepo, {
      userId: getTestUserId(),
      readingDetails: { bookId: book.id, endPage: 80, comment: 'Хорошо' },
    })

    const details = await sessionRepo.getReadingDetails(session.id)
    expect(details).not.toBeNull()
    expect(details!.startPage).toBe(50)
    expect(details!.endPage).toBe(80)
    expect(details!.comment).toBe('Хорошо')
  })
})
