import { BookRepository } from '@/application/ports/book-repository'
import { BookData, BookId, UserId } from '@/domain/types'
import { supabase } from './client'

function toData(row: any): BookData {
  return {
    id: row.id, userId: row.user_id, title: row.title, author: row.author,
    totalPages: row.total_pages ?? null, initialPage: row.initial_page ?? 0,
    currentPage: row.current_page ?? row.initial_page ?? 0,
    coverUrl: row.cover_url ?? null,
    status: row.status, createdAt: new Date(row.created_at),
    finishedAt: row.finished_at ? new Date(row.finished_at) : null,
    rating: row.rating ?? null,
    readMonth: row.read_month ?? null,
    readYear: row.read_year ?? null,
    note: row.note ?? null,
    deletedAt: row.deleted_at ? new Date(row.deleted_at) : null,
    updatedAt: new Date(row.updated_at),
  }
}

function toRow(data: BookData) {
  return {
    id: data.id, user_id: data.userId, title: data.title, author: data.author,
    total_pages: data.totalPages ?? null, initial_page: data.initialPage,
    current_page: data.currentPage,
    cover_url: data.coverUrl ?? null,
    status: data.status, created_at: data.createdAt.toISOString(),
    finished_at: data.finishedAt?.toISOString() ?? null,
    rating: data.rating ?? null,
    read_month: data.readMonth ?? null,
    read_year: data.readYear ?? null,
    note: data.note ?? null,
    deleted_at: data.deletedAt?.toISOString() ?? null,
    updated_at: data.updatedAt.toISOString(),
  }
}

export class SupabaseBookRepository implements BookRepository {
  async getAll(userId: UserId): Promise<BookData[]> {
    const { data, error } = await supabase.from('books').select('*').eq('user_id', userId)
    if (error) throw error
    return (data ?? []).map(toData)
  }

  async getByStatus(userId: UserId, status: 'reading' | 'finished'): Promise<BookData[]> {
    const { data, error } = await supabase.from('books').select('*').eq('user_id', userId).eq('status', status).is('deleted_at', null)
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

  async update(book: BookData): Promise<void> {
    const { error } = await supabase.from('books').update(toRow(book)).eq('id', book.id)
    if (error) throw error
  }

  async delete(bookId: BookId): Promise<void> {
    // Найти связанные сессии перед удалением reading_details
    const { data: detailsRows, error: fetchError } = await supabase
      .from('reading_details')
      .select('session_id')
      .eq('book_id', bookId)
    if (fetchError) throw fetchError
    const sessionIds = (detailsRows ?? []).map((row) => row.session_id as string)

    // Удалить связанные reading_details (FK без CASCADE)
    const { error: detailsError } = await supabase.from('reading_details').delete().eq('book_id', bookId)
    if (detailsError) throw detailsError

    if (sessionIds.length > 0) {
      const { error: sessionsError } = await supabase.from('activity_sessions').delete().in('id', sessionIds)
      if (sessionsError) throw sessionsError
    }

    // Удалить книгу
    const { error } = await supabase.from('books').delete().eq('id', bookId)
    if (error) throw error
  }

  async updateCoverUrl(bookId: string, coverUrl: string): Promise<void> {
    const { error } = await supabase.from('books').update({ cover_url: coverUrl, updated_at: new Date().toISOString() }).eq('id', bookId)
    if (error) throw error
  }
}
