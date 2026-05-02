import { SessionRepository } from '@/application/ports/session-repository'
import { BookRepository } from '@/application/ports/book-repository'
import { ActivityRepository } from '@/application/ports/activity-repository'
import { UserSettingsRepository } from '@/application/ports/user-settings-repository'
import {
  SessionData,
  BookData,
  ActivityData,
  ReadingDetailsData,
  BookId,
  SessionId,
  ActivityId,
  UserSettingsData,
} from '@/domain/types'
import { DispatcherMap } from './sync-worker'

export interface SyncRepos {
  sessionRepo: SessionRepository
  bookRepo: BookRepository
  activityRepo: ActivityRepository
  userSettingsRepo: UserSettingsRepository
}

export function createDispatchers(repos: SyncRepos): DispatcherMap {
  return {
    'session.save': (p) => repos.sessionRepo.save(p as SessionData),
    'session.delete': (p) => repos.sessionRepo.delete(p as SessionId),
    'session.saveReadingDetails': (p) =>
      repos.sessionRepo.saveReadingDetails(p as ReadingDetailsData),

    'book.save': (p) => repos.bookRepo.save(p as BookData),
    'book.update': (p) => repos.bookRepo.update(p as BookData),
    'book.updateCoverUrl': (p) => {
      const payload = p as { bookId: BookId; coverUrl: string }
      return repos.bookRepo.updateCoverUrl(payload.bookId, payload.coverUrl)
    },
    'book.delete': (p) => repos.bookRepo.delete(p as BookId),

    'activity.save': (p) => repos.activityRepo.save(p as ActivityData),
    'activity.archive': (p) => {
      const payload = p as { id: ActivityId }
      return repos.activityRepo.archive(payload.id)
    },
    'activity.unarchive': (p) => {
      const payload = p as { id: ActivityId }
      return repos.activityRepo.unarchive(payload.id)
    },
    'activity.delete': (p) => repos.activityRepo.delete(p as ActivityId),

    'userSettings.save': (p) => repos.userSettingsRepo.save(p as UserSettingsData),
  }
}
