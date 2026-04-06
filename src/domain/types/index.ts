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
}

export interface SessionData {
  id: SessionId
  userId: UserId
  activityId: ActivityId
  startedAt: Date
  stoppedAt: Date | null
  durationMs: number | null
  date: string // YYYY-MM-DD
}

export interface ReadingDetailsData {
  sessionId: SessionId
  bookId: BookId
  startPage: number
  endPage: number | null
  comment: string | null
}

export type BookStatus = 'reading' | 'finished'

export interface BookData {
  id: BookId
  userId: UserId
  title: string
  author: string | null
  totalPages: number | null
  initialPage: number
  coverUrl: string | null
  status: BookStatus
  createdAt: Date
  finishedAt: Date | null
  rating: number | null
  readMonth: number | null
  readYear: number | null
  note: string | null
}

export interface DailyTrend {
  date: string
  totalMs: number
}

export interface ActivityTimeBreakdown {
  activityId: ActivityId
  activityName: string
  activityIcon: string
  totalMs: number
  sessionCount: number
}

export interface StreakResult {
  activityId: ActivityId | null
  currentStreak: number
  longestStreak: number
}

export interface PeriodComparison {
  currentPeriodMs: number
  previousPeriodMs: number
  differenceMs: number
  percentChange: number
}

export interface ReadingStats {
  totalTimeMs: number
  totalPages: number
  booksFinished: number
  booksInProgress: number
  avgPagesPerSession: number
}
