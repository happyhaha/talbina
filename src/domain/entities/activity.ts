import { ActivityData, ActivityType, UserId } from '@/domain/types'
import { SYSTEM_ACTIVITY_NAMES } from '@/domain/constants'

export function isSystemActivityName(name: string): boolean {
  return SYSTEM_ACTIVITY_NAMES.includes(name)
}

interface CreateCustomActivityInput {
  userId: UserId
  name: string
  icon: string
}

export function createCustomActivity(input: CreateCustomActivityInput): ActivityData {
  if (!input.name.trim()) {
    throw new Error('Название не может быть пустым')
  }
  if (!input.icon.trim()) {
    throw new Error('Иконка не может быть пустой')
  }
  if (isSystemActivityName(input.name)) {
    throw new Error(`Название "${input.name}" совпадает с системным занятием`)
  }

  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    name: input.name.trim(),
    icon: input.icon.trim(),
    type: 'basic',
    isSystem: false,
    createdAt: new Date(),
  }
}

interface CreateSystemActivityInput {
  userId: UserId
  name: string
  icon: string
  type: ActivityType
}

export function createSystemActivity(input: CreateSystemActivityInput): ActivityData {
  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    name: input.name,
    icon: input.icon,
    type: input.type,
    isSystem: true,
    createdAt: new Date(),
  }
}
