import { ActivityData, ActivityId, UserId } from '@/domain/types'

export interface ActivityRepository {
  getAll(userId: UserId): Promise<ActivityData[]>
  getById(id: ActivityId): Promise<ActivityData | null>
  save(activity: ActivityData): Promise<void>
  delete(id: ActivityId): Promise<void>
  archive(id: ActivityId): Promise<void>
  unarchive(id: ActivityId): Promise<void>
}
