import { ActivityData, ActivityType, UserId } from '@/domain/types'
import { SYSTEM_ACTIVITY_NAMES, ACTIVITY_COLORS } from '@/domain/constants'

let colorIndex = 0
function nextColor(): string {
  const color = ACTIVITY_COLORS[colorIndex % ACTIVITY_COLORS.length]
  colorIndex++
  return color
}

export function isSystemActivityName(name: string): boolean {
  return (SYSTEM_ACTIVITY_NAMES as readonly string[]).includes(name)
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

  const now = new Date()

  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    name: input.name.trim(),
    icon: input.icon.trim(),
    color: nextColor(),
    type: 'basic',
    isSystem: false,
    createdAt: now,
    archivedAt: null,
    updatedAt: now,
  }
}

interface CreateSystemActivityInput {
  userId: UserId
  name: string
  icon: string
  type: ActivityType
}

export function createSystemActivity(input: CreateSystemActivityInput): ActivityData {
  const now = new Date()

  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    name: input.name,
    icon: input.icon,
    color: nextColor(),
    type: input.type,
    isSystem: true,
    createdAt: now,
    archivedAt: null,
    updatedAt: now,
  }
}
