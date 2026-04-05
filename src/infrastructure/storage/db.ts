import Dexie, { type EntityTable } from 'dexie'

interface ActivityRecord {
  id: string
  userId: string
  name: string
  icon: string
  type: string
  isSystem: boolean
  createdAt: string
  synced: boolean
}

interface SessionRecord {
  id: string
  userId: string
  activityId: string
  startedAt: string
  stoppedAt: string | null
  durationMs: number | null
  date: string
  synced: boolean
}

interface ReadingDetailRecord {
  sessionId: string
  bookId: string
  startPage: number
  endPage: number | null
  comment: string | null
  synced: boolean
}

interface BookRecord {
  id: string
  userId: string
  title: string
  author: string | null
  status: string
  createdAt: string
  finishedAt: string | null
  synced: boolean
}

const db = new Dexie('talbina') as Dexie & {
  activities: EntityTable<ActivityRecord, 'id'>
  sessions: EntityTable<SessionRecord, 'id'>
  readingDetails: EntityTable<ReadingDetailRecord, 'sessionId'>
  books: EntityTable<BookRecord, 'id'>
}

db.version(1).stores({
  activities: 'id, userId, [userId+name]',
  sessions: 'id, userId, activityId, date, [userId+date]',
  readingDetails: 'sessionId, bookId',
  books: 'id, userId, [userId+status]',
})

export { db }
export type { ActivityRecord, SessionRecord, ReadingDetailRecord, BookRecord }
