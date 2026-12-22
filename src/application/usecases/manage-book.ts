import { BookData, UserId, BookId } from '@/domain/types'
import { BookRepository } from '@/application/ports/book-repository'
import { createBook, createFinishedBook, finishBook, updateBook, FinishBookOptions } from '@/domain/entities/book'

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

export async function deleteBookUseCase(
  bookRepo: BookRepository,
  bookId: BookId
): Promise<void> {
  await bookRepo.delete(bookId)
}
