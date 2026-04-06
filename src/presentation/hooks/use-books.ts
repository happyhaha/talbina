import { useState, useEffect, useCallback } from 'react'
import { BookData } from '@/domain/types'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useAuth } from './use-auth'
import { createBookUseCase, finishBookUseCase } from '@/application/usecases/manage-book'

export function useBooks() {
  const { user } = useAuth()
  const { bookRepo } = useRepositories()
  const [books, setBooks] = useState<BookData[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!user) return
    const data = await bookRepo.getAll(user.id)
    setBooks(data)
    setLoading(false)
  }, [user, bookRepo])

  useEffect(() => { refresh() }, [refresh])

  const createBook = useCallback(async (title: string, author?: string, totalPages?: number, initialPage?: number): Promise<string | undefined> => {
    if (!user) return
    const book = await createBookUseCase(bookRepo, { userId: user.id, title, author, totalPages, initialPage })
    await refresh()
    return book.id
  }, [user, bookRepo, refresh])

  const finishBook = useCallback(async (bookId: string) => {
    await finishBookUseCase(bookRepo, bookId)
    await refresh()
  }, [bookRepo, refresh])

  const activeBooks = books.filter((b) => b.status === 'reading')
  const finishedBooks = books.filter((b) => b.status === 'finished')

  return { books, activeBooks, finishedBooks, loading, createBook, finishBook, refresh }
}
