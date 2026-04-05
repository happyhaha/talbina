import { SessionData, ReadingDetailsData, BookData, ReadingStats } from '@/domain/types'

export function calculateReadingStats(
  sessions: SessionData[],
  details: ReadingDetailsData[],
  books: BookData[]
): ReadingStats {
  const totalTimeMs = sessions.reduce((sum, s) => sum + (s.durationMs ?? 0), 0)

  const completedDetails = details.filter((d) => d.endPage !== null)
  const totalPages = completedDetails.reduce(
    (sum, d) => sum + (d.endPage! - d.startPage),
    0
  )

  const avgPagesPerSession =
    completedDetails.length > 0 ? totalPages / completedDetails.length : 0

  return {
    totalTimeMs,
    totalPages,
    booksFinished: books.filter((b) => b.status === 'finished').length,
    booksInProgress: books.filter((b) => b.status === 'reading').length,
    avgPagesPerSession,
  }
}
