import { ActivityData, UserId } from '@/domain/types'
import { ActivityRepository } from '@/application/ports/activity-repository'
import { createSystemActivity } from '@/domain/entities/activity'
import { SYSTEM_ACTIVITIES } from '@/domain/constants'

export async function addSystemActivityUseCase(
  activityRepo: ActivityRepository,
  userId: UserId,
  systemActivityName: string
): Promise<ActivityData> {
  const definition = SYSTEM_ACTIVITIES.find((a) => a.name === systemActivityName)
  if (!definition) {
    throw new Error(`Системное занятие "${systemActivityName}" не найдено`)
  }

  const activity = createSystemActivity({
    userId,
    name: definition.name,
    icon: definition.icon,
    type: definition.type,
  })
  await activityRepo.save(activity)
  return activity
}
