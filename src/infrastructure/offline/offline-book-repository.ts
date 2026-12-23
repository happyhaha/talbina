import { BookRepository } from '@/application/ports/book-repository'
import { BookData, BookId, BookStatus, UserId } from '@/domain/types'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { createPendingWrite } from '@/infrastructure/sync/pending-write'

export class OfflineBookRepository implements BookRepository {
  constructor(
    private store: LocalStore,
    private sync: SyncWorker,
  ) {}

  async getAll(userId: UserId): Promise<BookData[]> {
    return this.store.getByIndex('books', 'by-user', userId)
  }

  async getByStatus(userId: UserId, status: BookStatus): Promise<BookData[]> {
    const all = await this.getAll(userId)
    return all.filter((b) => b.status === status)
  }

  async getById(id: BookId): Promise<BookData | null> {
    const got = await this.store.get('books', id)
    return got ?? null
  }

  async save(book: BookData): Promise<void> {
    await this.store.put('books', book)
    await this.store.put(
      'pending_writes',
      createPendingWrite('book.save', book),
    )
    void this.sync.flush()
  }

  async update(book: BookData): Promise<void> {
    await this.store.put('books', book)
    await this.store.put(
      'pending_writes',
      createPendingWrite('book.update', book),
    )
    void this.sync.flush()
  }

  async delete(bookId: BookId): Promise<void> {
    const allDetails = await this.store.getAll('reading_details')
    for (const d of allDetails) {
      if (d.bookId === bookId) {
        await this.store.delete('reading_details', d.sessionId)
      }
    }
    await this.store.delete('books', bookId)
    await this.store.put(
      'pending_writes',
      createPendingWrite('book.delete', bookId),
    )
    void this.sync.flush()
  }

  async updateCoverUrl(bookId: BookId, coverUrl: string): Promise<void> {
    const existing = await this.store.get('books', bookId)
    if (!existing) {
      throw new Error(`Book ${bookId} not found`)
    }
    const updatedAt = new Date()
    const updated: BookData = { ...existing, coverUrl, updatedAt }
    await this.store.put('books', updated)
    await this.store.put(
      'pending_writes',
      createPendingWrite('book.updateCoverUrl', { bookId, coverUrl, updatedAt }),
    )
    void this.sync.flush()
  }
}
