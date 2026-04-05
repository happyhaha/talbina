import { describe, it, expect } from 'vitest'
import { createCustomActivity, createSystemActivity, isSystemActivityName } from '@/domain/entities/activity'

describe('Activity', () => {
  describe('createCustomActivity', () => {
    it('creates a basic activity with name and icon', () => {
      const activity = createCustomActivity({
        userId: 'user-1',
        name: 'Уборка',
        icon: '🧹',
      })

      expect(activity.name).toBe('Уборка')
      expect(activity.icon).toBe('🧹')
      expect(activity.type).toBe('basic')
      expect(activity.isSystem).toBe(false)
      expect(activity.userId).toBe('user-1')
      expect(activity.id).toBeDefined()
      expect(activity.createdAt).toBeInstanceOf(Date)
    })

    it('rejects names that match system activities', () => {
      expect(() =>
        createCustomActivity({ userId: 'user-1', name: 'Чтение', icon: '📖' })
      ).toThrow('совпадает с системным')
    })

    it('rejects empty name', () => {
      expect(() =>
        createCustomActivity({ userId: 'user-1', name: '', icon: '🧹' })
      ).toThrow('Название не может быть пустым')
    })

    it('rejects empty icon', () => {
      expect(() =>
        createCustomActivity({ userId: 'user-1', name: 'Уборка', icon: '' })
      ).toThrow('Иконка не может быть пустой')
    })
  })

  describe('createSystemActivity', () => {
    it('creates a system reading activity', () => {
      const activity = createSystemActivity({
        userId: 'user-1',
        name: 'Чтение',
        icon: '📖',
        type: 'reading',
      })

      expect(activity.name).toBe('Чтение')
      expect(activity.type).toBe('reading')
      expect(activity.isSystem).toBe(true)
    })
  })

  describe('isSystemActivityName', () => {
    it('returns true for system activity names', () => {
      expect(isSystemActivityName('Чтение')).toBe(true)
    })

    it('returns false for custom names', () => {
      expect(isSystemActivityName('Уборка')).toBe(false)
    })
  })
})
