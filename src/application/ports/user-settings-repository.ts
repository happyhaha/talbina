import { UserSettingsData, UserId } from '@/domain/types'

export interface UserSettingsRepository {
  get(userId: UserId): Promise<UserSettingsData | null>
  save(settings: UserSettingsData): Promise<void>
}
