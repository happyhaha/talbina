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

  const from = '2000-01-01'
  const to = '2099-12-31'

  const [activities, books, sessions, readingDetails, userSettings] = await Promise.all([
    repos.activityRepo.getAll(userId),
    repos.bookRepo.getAll(userId),
    repos.sessionRepo.getByDateRange(userId, from, to, true),
    repos.sessionRepo.getReadingDetailsByDateRange(userId, from, to, true),
    repos.userSettingsRepo.get(userId),
  ])

  const hasPendingWrites = (await store.getAll('pending_writes')).length > 0

  await mergeStore(store, 'activities', activities, a => a.id)
  await mergeBooksStore(store, books)
  await mergeStore(store, 'sessions', sessions, s => s.id)
  await mergeStore(store, 'reading_details', readingDetails, d => d.sessionId)
  if (userSettings) {
    await mergeStore(store, 'user_settings', [userSettings], s => s.userId)
  }

  if (!hasPendingWrites) {
    await reconcileDeletions(store, userId, {
      activities,
      books,
      sessions,
      readingDetails,
    })
  }

  await store.put('meta', { key: 'currentUserId', value: userId })
  await store.put('meta', { key: 'lastSyncedAt', value: Date.now() })
}

async function mergeBooksStore(
  store: LocalStore,
  remote: StoreValue<TalbinaSchema, 'books'>[],
): Promise<void> {
  for (const r of remote) {
    const local = await store.get('books', r.id)
    if (!local || local.updatedAt < r.updatedAt || (local as { currentPage?: number }).currentPage === undefined) {
      await store.put('books', r)
    }
  }
}

async function reconcileDeletions(
  store: LocalStore,
  userId: UserId,
  remote: {
    activities: { id: string }[]
    books: { id: string }[]
    sessions: { id: string }[]
    readingDetails: { sessionId: string }[]
  },
): Promise<void> {
  const remoteBookIds = new Set(remote.books.map((b) => b.id))
  const remoteActivityIds = new Set(remote.activities.map((a) => a.id))
  const remoteSessionIds = new Set(remote.sessions.map((s) => s.id))
  const remoteDetailSessionIds = new Set(remote.readingDetails.map((d) => d.sessionId))

  const [localBooks, localActivities, localSessions] = await Promise.all([
    store.getByIndex('books', 'by-user', userId),
    store.getByIndex('activities', 'by-user', userId),
    store.getByIndex('sessions', 'by-user', userId),
  ])

  const deletedBookIds = new Set<string>()
  for (const local of localBooks) {
    if (!remoteBookIds.has(local.id)) {
      deletedBookIds.add(local.id)
      await store.delete('books', local.id)
    }
  }

  for (const local of localActivities) {
    if (!remoteActivityIds.has(local.id)) {
      await store.delete('activities', local.id)
    }
  }

  const deletedSessionIds = new Set<string>()
  const userSessionIds = new Set<string>()
  for (const local of localSessions) {
    userSessionIds.add(local.id)
    if (!remoteSessionIds.has(local.id)) {
      deletedSessionIds.add(local.id)
      await store.delete('sessions', local.id)
    }
  }

  const allLocalSessions = await store.getAll('sessions')
  const knownSessionIds = new Set(allLocalSessions.map((s) => s.id))
  const localDetails = await store.getAll('reading_details')
  for (const detail of localDetails) {
    const belongsToDeletedBook = deletedBookIds.has(detail.bookId)
    const belongsToDeletedSession = deletedSessionIds.has(detail.sessionId)
    const belongsToThisUserOrOrphan =
      userSessionIds.has(detail.sessionId) || !knownSessionIds.has(detail.sessionId)
    if (
      belongsToDeletedBook ||
      belongsToDeletedSession ||
      (belongsToThisUserOrOrphan && !remoteDetailSessionIds.has(detail.sessionId))
    ) {
      await store.delete('reading_details', detail.sessionId)
    }
  }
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
