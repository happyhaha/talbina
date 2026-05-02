import { UserSettingsRepository } from '@/application/ports/user-settings-repository'
import { UserSettingsData, UserId } from '@/domain/types'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { createPendingWrite } from '@/infrastructure/sync/pending-write'

export class OfflineUserSettingsRepository implements UserSettingsRepository {
  constructor(
    private store: LocalStore,
    private sync: SyncWorker,
  ) {}

  async get(userId: UserId): Promise<UserSettingsData | null> {
    const got = await this.store.get('user_settings', userId)
    return got ?? null
  }

  async save(settings: UserSettingsData): Promise<void> {
    await this.store.put('user_settings', settings)
    await this.store.put(
      'pending_writes',
      createPendingWrite('userSettings.save', settings),
    )
    void this.sync.flush()
  }
}
