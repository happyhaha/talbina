import { ReadingDetailsData, SessionId, BookId } from '@/domain/types'

interface CreateReadingDetailsInput {
  sessionId: SessionId
  bookId: BookId
  startPage: number
  endPage: number | null
  comment: string | null
}

export function createReadingDetails(input: CreateReadingDetailsInput): ReadingDetailsData {
  if (input.startPage < 0) {
    throw new Error('Номер страницы не может быть отрицательным')
  }
  if (input.endPage !== null && input.endPage < input.startPage) {
    throw new Error('Конечная страница не может быть меньше начальной')
  }

  return {
    sessionId: input.sessionId,
    bookId: input.bookId,
    startPage: input.startPage,
    endPage: input.endPage,
    comment: input.comment?.trim() ?? null,
    deletedAt: null,
    updatedAt: new Date(),
  }
}

export function softDeleteReadingDetails(details: ReadingDetailsData, now = new Date()): ReadingDetailsData {
  return {
    ...details,
    deletedAt: now,
    updatedAt: now,
  }
}

export function restoreReadingDetails(details: ReadingDetailsData, now = new Date()): ReadingDetailsData {
  return {
    ...details,
    deletedAt: null,
    updatedAt: now,
  }
}
