import { BookRepository } from '@/application/ports/book-repository'
import { BookData, BookId, UserId } from '@/domain/types'
import { supabase } from './client'

function toData(row: any): BookData {
  return {
    id: row.id, userId: row.user_id, title: row.title, author: row.author,
    status: row.status, createdAt: new Date(row.created_at),
    finishedAt: row.finished_at ? new Date(row.finished_at) : null,
  }
}

function toRow(data: BookData) {
  return {
    id: data.id, user_id: data.userId, title: data.title, author: data.author,
    status: data.status, created_at: data.createdAt.toISOString(),
    finished_at: data.finishedAt?.toISOString() ?? null,
  }
}

export class SupabaseBookRepository implements BookRepository {
  async getAll(userId: UserId): Promise<BookData[]> {
    const { data, error } = await supabase.from('books').select('*').eq('user_id', userId)
    if (error) throw error
    return (data ?? []).map(toData)
  }

  async getByStatus(userId: UserId, status: 'reading' | 'finished'): Promise<BookData[]> {
    const { data, error } = await supabase.from('books').select('*').eq('user_id', userId).eq('status', status)
    if (error) throw error
    return (data ?? []).map(toData)
  }

  async getById(id: BookId): Promise<BookData | null> {
    const { data, error } = await supabase.from('books').select('*').eq('id', id).maybeSingle()
    if (error) throw error
    return data ? toData(data) : null
  }

  async save(book: BookData): Promise<void> {
    const { error } = await supabase.from('books').upsert(toRow(book))
    if (error) throw error
  }
}
