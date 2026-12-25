import { BookData, UserId } from '@/domain/types'

interface CreateBookInput {
  userId: UserId
  title: string
  author?: string
  totalPages?: number
  initialPage?: number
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

export function createBook(input: CreateBookInput): BookData {
  if (!input.title.trim()) {
    throw new Error('Название книги не может быть пустым')
  }

  const initialPage = input.initialPage ?? 0
  const isAlreadyFinished = input.totalPages != null && initialPage >= input.totalPages
  const now = new Date()

  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    title: input.title.trim(),
    author: input.author?.trim() ?? null,
    totalPages: input.totalPages ?? null,
    initialPage,
    currentPage: initialPage,
    coverUrl: null,
    status: isAlreadyFinished ? 'finished' : 'reading',
    createdAt: now,
    finishedAt: isAlreadyFinished ? now : null,
    rating: null,
    readMonth: isAlreadyFinished ? now.getMonth() + 1 : null,
    readYear: isAlreadyFinished ? now.getFullYear() : null,
    note: null,
    deletedAt: null,
    updatedAt: now,
  }
}

export function createFinishedBook(input: CreateFinishedBookInput): BookData {
  if (!input.title.trim()) {
    throw new Error('Название книги не может быть пустым')
  }

  const now = new Date()

  return {
    id: crypto.randomUUID(),
    userId: input.userId,
    title: input.title.trim(),
    author: input.author?.trim() ?? null,
    totalPages: input.totalPages ?? null,
    initialPage: 0,
    currentPage: input.totalPages ?? 0,
    coverUrl: input.coverUrl ?? null,
    status: 'finished',
    createdAt: now,
    finishedAt: now,
    rating: input.rating ?? null,
    readMonth: input.readMonth,
    readYear: input.readYear,
    note: input.note ?? null,
    deletedAt: null,
    updatedAt: now,
  }
}

export function updateBook(book: BookData, input: UpdateBookInput): BookData {
  return {
    ...book,
    ...(input.title !== undefined ? { title: input.title.trim() } : {}),
    ...(input.author !== undefined ? { author: input.author?.trim() ?? null } : {}),
    ...(input.totalPages !== undefined ? { totalPages: input.totalPages } : {}),
    ...(input.currentPage !== undefined ? { currentPage: Math.max(0, input.currentPage) } : {}),
    ...(input.coverUrl !== undefined ? { coverUrl: input.coverUrl } : {}),
    ...(input.rating !== undefined ? { rating: input.rating } : {}),
    ...(input.readMonth !== undefined ? { readMonth: input.readMonth } : {}),
    ...(input.readYear !== undefined ? { readYear: input.readYear } : {}),
    ...(input.note !== undefined ? { note: input.note } : {}),
    updatedAt: new Date(),
  }
}

export function setBookCurrentPage(book: BookData, currentPage: number, now = new Date()): BookData {
  return {
    ...book,
    currentPage: Math.max(0, currentPage),
    updatedAt: now,
  }
}

export function softDeleteBook(book: BookData, now = new Date()): BookData {
  return {
    ...book,
    deletedAt: now,
    updatedAt: now,
  }
}

export function restoreBook(book: BookData, now = new Date()): BookData {
  return {
    ...book,
    deletedAt: null,
    updatedAt: now,
  }
}

export interface FinishBookOptions {
  finishedAt?: Date
  readMonth?: number
  readYear?: number
}

export function finishBook(book: BookData, options?: FinishBookOptions): BookData {
  if (book.status === 'finished') {
    throw new Error('Книга уже прочитана')
  }

  const now = new Date()
  const finishedAt = options?.finishedAt ?? now

  return {
    ...book,
    status: 'finished',
    finishedAt,
    readMonth: options?.readMonth ?? book.readMonth ?? finishedAt.getMonth() + 1,
    readYear: options?.readYear ?? book.readYear ?? finishedAt.getFullYear(),
    updatedAt: now,
  }
}
