export type ActivityType = 'basic' | 'reading'

export type ActivityId = string
export type SessionId = string
export type BookId = string
export type UserId = string

export interface ActivityData {
  id: ActivityId
  userId: UserId
  name: string
  icon: string
  color: string | null
  type: ActivityType
  isSystem: boolean
  createdAt: Date
  archivedAt: Date | null
  updatedAt: Date
}

export interface SessionData {
  id: SessionId
  userId: UserId
  activityId: ActivityId | null
  startedAt: Date
  stoppedAt: Date | null
  durationMs: number | null
  pausedAt: Date | null
  totalPausedMs: number
  date: string // YYYY-MM-DD
  deletedAt?: Date | null
  updatedAt: Date
}

export interface ReadingDetailsData {
  sessionId: SessionId
  bookId: BookId
  startPage: number
  endPage: number | null
  comment: string | null
  deletedAt?: Date | null
  updatedAt: Date
}

export type BookStatus = 'reading' | 'finished'

export interface BookData {
  id: BookId
  userId: UserId
  title: string
  author: string | null
  totalPages: number | null
  initialPage: number
  currentPage: number
  coverUrl: string | null
  status: BookStatus
  createdAt: Date
  finishedAt: Date | null
  rating: number | null
  readMonth: number | null
  readYear: number | null
  note: string | null
  deletedAt?: Date | null
  updatedAt: Date
}

export interface StreakResult {
  activityId: ActivityId | null
  currentStreak: number
  longestStreak: number
}

export interface UserSettingsData {
  userId: UserId
  welcomeSeen: boolean
  dismissedHints: string[]
  createdAt: Date
  updatedAt: Date
}
