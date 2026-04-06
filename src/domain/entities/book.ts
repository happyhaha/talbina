import { BookData, UserId } from '@/domain/types'

interface CreateBookInput {
  userId: UserId
  title: string
  author?: string
  totalPages?: number
  initialPage?: number
}

export function createBook(input: CreateBookInput): BookData {
  if (!input.title.trim()) {
    throw new Error('Название книги не может быть пустым')
  }

  const initialPage = input.initialPage ?? 0
  const isAlreadyFinished = input.totalPages != null && initialPage >= input.totalPages

  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    title: input.title.trim(),
    author: input.author?.trim() ?? null,
    totalPages: input.totalPages ?? null,
    initialPage,
    coverUrl: null,
    status: isAlreadyFinished ? 'finished' : 'reading',
    createdAt: new Date(),
    finishedAt: isAlreadyFinished ? new Date() : null,
  }
}

export function finishBook(book: BookData): BookData {
  if (book.status === 'finished') {
    throw new Error('Книга уже прочитана')
  }

  return {
    ...book,
    status: 'finished',
    finishedAt: new Date(),
  }
}
