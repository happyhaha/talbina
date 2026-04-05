import { describe, it, expect, vi } from 'vitest'
import { createActivityUseCase } from '@/application/usecases/create-activity'
import { ActivityRepository } from '@/application/ports/activity-repository'

function mockActivityRepo(): ActivityRepository {
  return { getAll: vi.fn().mockResolvedValue([]), getById: vi.fn(), save: vi.fn().mockResolvedValue(undefined), delete: vi.fn() }
}

describe('CreateActivity', () => {
  it('creates a custom activity', async () => {
    const repo = mockActivityRepo()
    const result = await createActivityUseCase(repo, { userId: 'user-1', name: 'Уборка', icon: '🧹' })
    expect(result.name).toBe('Уборка')
    expect(result.isSystem).toBe(false)
    expect(repo.save).toHaveBeenCalledOnce()
  })

  it('rejects system activity names', async () => {
    const repo = mockActivityRepo()
    await expect(createActivityUseCase(repo, { userId: 'user-1', name: 'Чтение', icon: '📖' })).rejects.toThrow('совпадает с системным')
  })
})
