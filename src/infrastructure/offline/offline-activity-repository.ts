import { ActivityRepository } from '@/application/ports/activity-repository'
import { ActivityData, ActivityId, UserId } from '@/domain/types'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { createPendingWrite } from '@/infrastructure/sync/pending-write'

export class OfflineActivityRepository implements ActivityRepository {
  constructor(
    private store: LocalStore,
    private sync: SyncWorker,
  ) {}

  async getAll(userId: UserId): Promise<ActivityData[]> {
    return this.store.getByIndex('activities', 'by-user', userId)
  }

  async getById(id: ActivityId): Promise<ActivityData | null> {
    const got = await this.store.get('activities', id)
    return got ?? null
  }

  async save(activity: ActivityData): Promise<void> {
    await this.store.put('activities', activity)
    await this.store.put(
      'pending_writes',
      createPendingWrite('activity.save', activity),
    )
    void this.sync.flush()
  }

  async delete(id: ActivityId): Promise<void> {
    await this.store.delete('activities', id)
    await this.store.put(
      'pending_writes',
      createPendingWrite('activity.delete', id),
    )
    void this.sync.flush()
  }

  async archive(id: ActivityId): Promise<void> {
    const existing = await this.store.get('activities', id)
    if (!existing) {
      throw new Error(`Activity ${id} not found`)
    }
    const now = new Date()
    const updated: ActivityData = {
      ...existing,
      archivedAt: now,
      updatedAt: now,
    }
    await this.store.put('activities', updated)
    await this.store.put(
      'pending_writes',
      createPendingWrite('activity.archive', {
        id,
        archivedAt: now,
        updatedAt: now,
      }),
    )
    void this.sync.flush()
  }

  async unarchive(id: ActivityId): Promise<void> {
    const existing = await this.store.get('activities', id)
    if (!existing) {
      throw new Error(`Activity ${id} not found`)
    }
    const now = new Date()
    const updated: ActivityData = {
      ...existing,
      archivedAt: null,
      updatedAt: now,
    }
    await this.store.put('activities', updated)
    await this.store.put(
      'pending_writes',
      createPendingWrite('activity.unarchive', { id, updatedAt: now }),
    )
    void this.sync.flush()
  }
}
