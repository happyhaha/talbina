import { BookData, UserId, BookId } from '@/domain/types'
import { BookRepository } from '@/application/ports/book-repository'
import { createBook, finishBook } from '@/domain/entities/book'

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
  bookId: BookId
): Promise<BookData> {
  const book = await bookRepo.getById(bookId)
  if (!book) {
    throw new Error('Книга не найдена')
  }

  const finished = finishBook(book)
  await bookRepo.save(finished)
  return finished
}
