import { db } from '@/infrastructure/storage/db'
import { supabase } from '@/infrastructure/supabase/client'

async function syncTable(
  tableName: 'activities' | 'sessions' | 'books' | 'readingDetails',
  remoteTable: string,
  toRow: (record: any) => any
) {
  const unsynced = await db[tableName].filter((r: any) => !r.synced).toArray()

  for (const record of unsynced) {
    const row = toRow(record)
    const { error } = await supabase.from(remoteTable).upsert(row)

    if (!error) {
      const key = tableName === 'readingDetails' ? record.sessionId : record.id
      await db[tableName].update(key, { synced: true })
    }
  }
}

export async function syncAll(): Promise<void> {
  const online = navigator.onLine
  if (!online) return

  await syncTable('activities', 'activities', (r) => ({
    id: r.id, user_id: r.userId, name: r.name, icon: r.icon,
    type: r.type, is_system: r.isSystem, created_at: r.createdAt,
  }))

  await syncTable('sessions', 'activity_sessions', (r) => ({
    id: r.id, user_id: r.userId, activity_id: r.activityId,
    started_at: r.startedAt, stopped_at: r.stoppedAt,
    duration_ms: r.durationMs, date: r.date,
  }))

  await syncTable('books', 'books', (r) => ({
    id: r.id, user_id: r.userId, title: r.title, author: r.author,
    status: r.status, created_at: r.createdAt, finished_at: r.finishedAt,
  }))

  await syncTable('readingDetails', 'reading_details', (r) => ({
    session_id: r.sessionId, book_id: r.bookId,
    start_page: r.startPage, end_page: r.endPage, comment: r.comment,
  }))
}

export function startAutoSync(intervalMs: number = 30000): () => void {
  const id = setInterval(syncAll, intervalMs)
  window.addEventListener('online', syncAll)

  return () => {
    clearInterval(id)
    window.removeEventListener('online', syncAll)
  }
}
