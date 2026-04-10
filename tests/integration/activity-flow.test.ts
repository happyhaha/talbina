import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest'
import { setupTestUser, teardownTestUser, cleanupTestData, getTestUserId, sessionRepo, activityRepo } from './helpers'
import { addSystemActivityUseCase } from '@/application/usecases/add-system-activity'
import { createActivityUseCase } from '@/application/usecases/create-activity'
import { startTimer } from '@/application/usecases/start-timer'
import { stopTimer } from '@/application/usecases/stop-timer'

beforeAll(async () => { await setupTestUser() })
afterAll(async () => { await teardownTestUser() })
afterEach(async () => { await cleanupTestData() })

describe('Activity flow', () => {
  it('12. создать системную активность', async () => {
    const activity = await addSystemActivityUseCase(activityRepo, getTestUserId(), 'Чтение')

    const fromDb = await activityRepo.getById(activity.id)
    expect(fromDb).not.toBeNull()
    expect(fromDb!.type).toBe('reading')
    expect(fromDb!.isSystem).toBe(true)
    expect(fromDb!.name).toBe('Чтение')
    expect(fromDb!.icon).toBe('📖')
  })

  it('13. создать пользовательскую активность', async () => {
    const activity = await createActivityUseCase(activityRepo, {
      userId: getTestUserId(),
      name: 'Медитация',
      icon: '🧘',
    })

    const fromDb = await activityRepo.getById(activity.id)
    expect(fromDb).not.toBeNull()
    expect(fromDb!.type).toBe('basic')
    expect(fromDb!.isSystem).toBe(false)
    expect(fromDb!.color).not.toBeNull()
  })

  it('14. архивировать / разархивировать', async () => {
    const activity = await createActivityUseCase(activityRepo, {
      userId: getTestUserId(),
      name: 'Спорт',
      icon: '🏃',
    })

    await activityRepo.archive(activity.id)
    const archived = await activityRepo.getById(activity.id)
    expect(archived!.archivedAt).not.toBeNull()

    await activityRepo.unarchive(activity.id)
    const unarchived = await activityRepo.getById(activity.id)
    expect(unarchived!.archivedAt).toBeNull()
  })

  it('15. получить все активности пользователя', async () => {
    await addSystemActivityUseCase(activityRepo, getTestUserId(), 'Чтение')
    await createActivityUseCase(activityRepo, { userId: getTestUserId(), name: 'Спорт', icon: '🏃' })
    await createActivityUseCase(activityRepo, { userId: getTestUserId(), name: 'Учёба', icon: '📚' })

    const all = await activityRepo.getAll(getTestUserId())
    expect(all).toHaveLength(3)
  })

  it('16. удаление активности с сессиями — FK constraint', async () => {
    const activity = await createActivityUseCase(activityRepo, {
      userId: getTestUserId(),
      name: 'Удаляемая',
      icon: '❌',
    })

    await startTimer(sessionRepo, { userId: getTestUserId(), activityId: activity.id })
    await stopTimer(sessionRepo, { userId: getTestUserId() })

    // Supabase может вернуть success даже при FK constraint violation —
    // проверяем двумя способами: либо delete бросает, либо активность всё ещё в БД
    let deleteThrew = false
    try {
      await activityRepo.delete(activity.id)
    } catch {
      deleteThrew = true
    }

    if (!deleteThrew) {
      // FK constraint не бросил ошибку через PostgREST — проверяем что активность осталась
      const still = await activityRepo.getById(activity.id)
      expect(still).not.toBeNull()
    }
    // Если бросил — тест прошёл
  })
})
