import { BookData, UserId, BookId } from '@/domain/types'
import { BookRepository } from '@/application/ports/book-repository'
import { SessionRepository } from '@/application/ports/session-repository'
import {
  createBook,
  createFinishedBook,
  finishBook,
  updateBook,
  setBookCurrentPage,
  softDeleteBook,
  restoreBook,
  FinishBookOptions,
} from '@/domain/entities/book'
import { softDeleteSession, restoreSession } from '@/domain/entities/session'
import { softDeleteReadingDetails, restoreReadingDetails } from '@/domain/entities/reading-details'

export const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000
const CASCADE_TIME_WINDOW_MS = 5000

interface CreateBookInput {
  userId: UserId
  title: string
  author?: string
  totalPages?: number
  initialPage?: number
}

export async function createBookUseCase(
  bookRepo: BookRepository,
  input: CreateBookInput
): Promise<BookData> {
  const book = createBook(input)
  await bookRepo.save(book)
  return book
}

export async function finishBookUseCase(
  bookRepo: BookRepository,
  bookId: BookId,
  options?: FinishBookOptions
): Promise<BookData> {
  const book = await bookRepo.getById(bookId)
  if (!book) {
    throw new Error('Книга не найдена')
  }

  const finished = finishBook(book, options)
  await bookRepo.save(finished)
  return finished
}

interface CreateFinishedBookInput {
  userId: UserId
  title: string
  author?: string
  totalPages?: number
  coverUrl?: string
  rating?: number
  readMonth: number
  readYear: number
  note?: string
}

export async function createFinishedBookUseCase(
  bookRepo: BookRepository,
  input: CreateFinishedBookInput
): Promise<BookData> {
  const book = createFinishedBook(input)
  await bookRepo.save(book)
  return book
}

interface UpdateBookInput {
  title?: string
  author?: string
  totalPages?: number | null
  currentPage?: number
  coverUrl?: string | null
  rating?: number | null
  readMonth?: number
  readYear?: number
  note?: string | null
}

export async function updateBookUseCase(
  bookRepo: BookRepository,
  bookId: BookId,
  input: UpdateBookInput
): Promise<BookData> {
  const book = await bookRepo.getById(bookId)
  if (!book) {
    throw new Error('Книга не найдена')
  }

  const updated = updateBook(book, input)
  await bookRepo.save(updated)
  return updated
}

export async function recalculateBookCurrentPageUseCase(
  bookRepo: BookRepository,
  sessionRepo: SessionRepository,
  bookId: BookId,
): Promise<BookData | null> {
  const book = await bookRepo.getById(bookId)
  if (!book) return null

  const allDetails = await sessionRepo.getReadingDetailsByDateRange(
    book.userId,
    '2000-01-01',
    '2099-12-31',
    false,
  )
  const bookDetails = allDetails.filter((d) => d.bookId === bookId)
  const maxPage = Math.max(
    book.initialPage ?? 0,
    ...bookDetails.map((d) => d.endPage ?? d.startPage),
  )

  if (book.currentPage === maxPage) return book
  const updated = setBookCurrentPage(book, maxPage)
  await bookRepo.save(updated)
  return updated
}

export async function deleteBookUseCase(
  bookRepo: BookRepository,
  bookId: BookId,
  sessionRepo?: SessionRepository,
): Promise<void> {
  const book = await bookRepo.getById(bookId)
  if (!book) return

  const now = new Date()
  await bookRepo.save(softDeleteBook(book, now))

  if (sessionRepo) {
    const allDetails = await sessionRepo.getReadingDetailsByDateRange(
      book.userId,
      '2000-01-01',
      '2099-12-31',
      false,
    )
    const bookDetails = allDetails.filter((d) => d.bookId === bookId)
    for (const detail of bookDetails) {
      await sessionRepo.saveReadingDetails(softDeleteReadingDetails(detail, now))
      const session = await sessionRepo.getById(detail.sessionId)
      if (session && !session.deletedAt) {
        await sessionRepo.save(softDeleteSession(session, now))
      }
    }
  }
}

export async function restoreBookUseCase(
  bookRepo: BookRepository,
  bookId: BookId,
  sessionRepo?: SessionRepository,
): Promise<BookData> {
  const book = await bookRepo.getById(bookId)
  if (!book) {
    throw new Error('Книга не найдена')
  }

  const bookDeletedAtMs = book.deletedAt?.getTime() ?? null
  const now = new Date()
  const restored = restoreBook(book, now)
  await bookRepo.save(restored)

  if (sessionRepo && bookDeletedAtMs != null) {
    const allDetails = await sessionRepo.getReadingDetailsByDateRange(
      book.userId,
      '2000-01-01',
      '2099-12-31',
      true,
    )
    const matching = allDetails.filter(
      (d) =>
        d.bookId === bookId &&
        d.deletedAt != null &&
        Math.abs(d.deletedAt.getTime() - bookDeletedAtMs) <= CASCADE_TIME_WINDOW_MS,
    )
    for (const detail of matching) {
      await sessionRepo.saveReadingDetails(restoreReadingDetails(detail, now))
      const session = await sessionRepo.getById(detail.sessionId)
      if (
        session &&
        session.deletedAt != null &&
        Math.abs(session.deletedAt.getTime() - bookDeletedAtMs) <= CASCADE_TIME_WINDOW_MS
      ) {
        await sessionRepo.save(restoreSession(session, now))
      }
    }
    const recalculated = await recalculateBookCurrentPageUseCase(bookRepo, sessionRepo, bookId)
    if (recalculated) return recalculated
  }

  return restored
}

export async function permanentlyDeleteBookUseCase(
  bookRepo: BookRepository,
  bookId: BookId,
): Promise<void> {
  await bookRepo.delete(bookId)
}

export async function purgeExpiredTrashUseCase(
  bookRepo: BookRepository,
  userId: UserId,
  now = new Date(),
): Promise<number> {
  const allBooks = await bookRepo.getAll(userId)
  let purged = 0
  for (const book of allBooks) {
    if (book.deletedAt && now.getTime() - book.deletedAt.getTime() >= TRASH_RETENTION_MS) {
      await bookRepo.delete(book.id)
      purged++
    }
  }
  return purged
}
