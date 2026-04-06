import { describe, it, expect, vi } from 'vitest'
import { addSystemActivityUseCase } from '@/application/usecases/add-system-activity'
import { ActivityRepository } from '@/application/ports/activity-repository'

function mockActivityRepo(): ActivityRepository {
  return {
    getAll: vi.fn().mockResolvedValue([]),
    getById: vi.fn(),
    save: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn(),
    archive: vi.fn(),
    unarchive: vi.fn(),
  }
}

describe('addSystemActivityUseCase', () => {
  it('creates reading activity', async () => {
    const repo = mockActivityRepo()
    const result = await addSystemActivityUseCase(repo, 'user-1', 'Чтение')
    expect(result.name).toBe('Чтение')
    expect(result.type).toBe('reading')
    expect(result.isSystem).toBe(true)
    expect(repo.save).toHaveBeenCalledOnce()
  })

  it('throws for unknown system activity', async () => {
    const repo = mockActivityRepo()
    await expect(
      addSystemActivityUseCase(repo, 'user-1', 'Несуществующее')
    ).rejects.toThrow('не найдено')
  })
})
