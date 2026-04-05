import { ActivityData, UserId } from '@/domain/types'
import { ActivityRepository } from '@/application/ports/activity-repository'
import { createCustomActivity } from '@/domain/entities/activity'

interface CreateActivityInput {
  userId: UserId
  name: string
  icon: string
}

export async function createActivityUseCase(
  activityRepo: ActivityRepository,
  input: CreateActivityInput
): Promise<ActivityData> {
  const activity = createCustomActivity(input)
  await activityRepo.save(activity)
  return activity
}
