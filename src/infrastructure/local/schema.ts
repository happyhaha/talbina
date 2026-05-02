import { DBSchema } from 'idb'
import {
  ActivityData,
  SessionData,
  ReadingDetailsData,
  BookData,
  UserSettingsData,
} from '@/domain/types'

export const DB_NAME = 'talbina'
export const DB_VERSION = 2

export type PendingWriteType =
  | 'session.save'
  | 'session.delete'
  | 'session.saveReadingDetails'
  | 'book.save'
  | 'book.update'
  | 'book.updateCoverUrl'
  | 'book.delete'
  | 'activity.save'
  | 'activity.archive'
  | 'activity.unarchive'
  | 'activity.delete'
  | 'userSettings.save'

export interface PendingWriteRecord {
  id: string
  type: PendingWriteType
  payload: unknown
  createdAt: number
  retries: number
  lastError: string | null
}

export interface MetaRecord {
  key: string
  value: unknown
}

export interface TalbinaSchema extends DBSchema {
  activities: {
    key: string
    value: ActivityData
    indexes: { 'by-user': string }
  }
  sessions: {
    key: string
    value: SessionData
    indexes: { 'by-user': string; 'by-activity': string; 'by-date': string }
  }
  reading_details: {
    key: string
    value: ReadingDetailsData
  }
  books: {
    key: string
    value: BookData
    indexes: { 'by-user': string; 'by-status': string }
  }
  pending_writes: {
    key: string
    value: PendingWriteRecord
    indexes: { 'by-created-at': number }
  }
  meta: {
    key: string
    value: MetaRecord
  }
  user_settings: {
    key: string
    value: UserSettingsData
  }
}
