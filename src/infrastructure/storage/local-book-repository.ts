import { BookRepository } from '@/application/ports/book-repository'
import { BookData, BookId, UserId } from '@/domain/types'
import { db } from './db'

function toData(record: any): BookData {
  return {
    ...record,
    createdAt: new Date(record.createdAt),
    finishedAt: record.finishedAt ? new Date(record.finishedAt) : null,
  }
}

function toRecord(data: BookData) {
  return {
    ...data,
    createdAt: data.createdAt.toISOString(),
    finishedAt: data.finishedAt?.toISOString() ?? null,
    synced: false,
  }
}

export class LocalBookRepository implements BookRepository {
  async getAll(userId: UserId): Promise<BookData[]> {
    const records = await db.books.where('userId').equals(userId).toArray()
    return records.map(toData)
  }

  async getByStatus(userId: UserId, status: 'reading' | 'finished'): Promise<BookData[]> {
    const records = await db.books
      .where('[userId+status]')
      .equals([userId, status])
      .toArray()
    return records.map(toData)
  }

  async getById(id: BookId): Promise<BookData | null> {
    const record = await db.books.get(id)
    return record ? toData(record) : null
  }

  async save(book: BookData): Promise<void> {
    await db.books.put(toRecord(book))
  }
}
