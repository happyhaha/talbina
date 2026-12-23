import { useState, useEffect, useCallback } from 'react'
import { BookData } from '@/domain/types'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useAuth } from './use-auth'
import {
  createBookUseCase,
  finishBookUseCase,
  createFinishedBookUseCase,
  updateBookUseCase,
  deleteBookUseCase,
} from '@/application/usecases/manage-book'

export function useBooks() {
  const { user } = useAuth()
  const { bookRepo, localStore } = useRepositories()
  const [books, setBooks] = useState<BookData[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!user) return
    const data = await bookRepo.getAll(user.id)
    setBooks(data)
    setLoading(false)
  }, [user, bookRepo])

  useEffect(() => {
    void refresh()
    return localStore.subscribe((store) => {
      if (store === 'books' || store === '*') {
        void refresh()
      }
    })
  }, [refresh, localStore])

  const createBook = useCallback(async (title: string, author?: string, totalPages?: number, initialPage?: number): Promise<string | undefined> => {
    if (!user) return
    const book = await createBookUseCase(bookRepo, { userId: user.id, title, author, totalPages, initialPage })
    await refresh()
    return book.id
  }, [user, bookRepo, refresh])

  const finishBook = useCallback(async (bookId: string, options?: { finishedAt?: Date; readMonth?: number; readYear?: number }) => {
    await finishBookUseCase(bookRepo, bookId, options)
    await refresh()
  }, [bookRepo, refresh])

  const deleteBook = useCallback(async (bookId: string) => {
    await deleteBookUseCase(bookRepo, bookId)
    await refresh()
  }, [bookRepo, refresh])

  const createFinishedBook = useCallback(async (input: {
    title: string; author?: string; rating?: number;
    readMonth: number; readYear: number; note?: string; coverUrl?: string;
  }): Promise<string | undefined> => {
    if (!user) return
    const book = await createFinishedBookUseCase(bookRepo, { userId: user.id, ...input })
    await refresh()
    return book.id
  }, [user, bookRepo, refresh])

  const updateBookFields = useCallback(async (bookId: string, input: {
    title?: string; author?: string; rating?: number | null;
    readMonth?: number; readYear?: number; note?: string | null;
    coverUrl?: string | null; totalPages?: number | null;
  }) => {
    await updateBookUseCase(bookRepo, bookId, input)
    await refresh()
  }, [bookRepo, refresh])

  const activeBooks = books.filter((b) => b.status === 'reading').sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  const finishedBooks = books.filter((b) => b.status === 'finished').sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

  return { books, activeBooks, finishedBooks, loading, createBook, createFinishedBook, updateBookFields, finishBook, deleteBook, refresh }
}
