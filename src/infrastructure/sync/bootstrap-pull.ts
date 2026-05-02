import { LocalStore } from '@/infrastructure/local/local-store'
import { SessionRepository } from '@/application/ports/session-repository'
import { BookRepository } from '@/application/ports/book-repository'
import { ActivityRepository } from '@/application/ports/activity-repository'
import { UserSettingsRepository } from '@/application/ports/user-settings-repository'
import { UserId } from '@/domain/types'
import { TalbinaSchema } from '@/infrastructure/local/schema'
import { StoreKey, StoreValue } from 'idb'

export interface BootstrapRepos {
  sessionRepo: SessionRepository
  bookRepo: BookRepository
  activityRepo: ActivityRepository
  userSettingsRepo: UserSettingsRepository
}

export async function bootstrapPull(
  store: LocalStore,
  repos: BootstrapRepos,
  userId: UserId,
): Promise<void> {
  const meta = await store.get('meta', 'currentUserId')
  if (meta && meta.value !== userId) {
    await store.clearAll()
  }

  const oneYearAgo = new Date()
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1)
  const from = oneYearAgo.toISOString().slice(0, 10)
  const today = new Date().toISOString().slice(0, 10)

  const [activities, books, sessions, readingDetails, userSettings] = await Promise.all([
    repos.activityRepo.getAll(userId),
    repos.bookRepo.getAll(userId),
    repos.sessionRepo.getByDateRange(userId, from, today),
    repos.sessionRepo.getReadingDetailsByDateRange(userId, from, today),
    repos.userSettingsRepo.get(userId),
  ])

  await mergeStore(store, 'activities', activities, a => a.id)
  await mergeStore(store, 'books', books, b => b.id)
  await mergeStore(store, 'sessions', sessions, s => s.id)
  await mergeStore(store, 'reading_details', readingDetails, d => d.sessionId)
  if (userSettings) {
    await mergeStore(store, 'user_settings', [userSettings], s => s.userId)
  }

  await store.put('meta', { key: 'currentUserId', value: userId })
  await store.put('meta', { key: 'lastSyncedAt', value: Date.now() })
}

async function mergeStore<
  S extends 'activities' | 'sessions' | 'books' | 'reading_details' | 'user_settings',
>(
  store: LocalStore,
  storeName: S,
  remote: StoreValue<TalbinaSchema, S>[],
  getKey: (v: StoreValue<TalbinaSchema, S>) => string,
): Promise<void> {
  for (const r of remote) {
    const key = getKey(r) as StoreKey<TalbinaSchema, S>
    const local = await store.get(storeName, key)
    if (!local || local.updatedAt < r.updatedAt) {
      await store.put(storeName, r)
    }
  }
}
