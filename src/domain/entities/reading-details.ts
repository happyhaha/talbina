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
    updatedAt: new Date(),
  }
}
