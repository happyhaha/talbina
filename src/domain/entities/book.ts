import { BookData, UserId } from '@/domain/types'

interface CreateBookInput {
  userId: UserId
  title: string
  author?: string
  totalPages?: number
}

export function createBook(input: CreateBookInput): BookData {
  if (!input.title.trim()) {
    throw new Error('Название книги не может быть пустым')
  }

  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    title: input.title.trim(),
    author: input.author?.trim() ?? null,
    totalPages: input.totalPages ?? null,
    coverUrl: null,
    status: 'reading',
    createdAt: new Date(),
    finishedAt: null,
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
