import { ActivityRepository } from '@/application/ports/activity-repository'
import { ActivityData, ActivityId, UserId } from '@/domain/types'
import { supabase } from './client'

function toData(row: any): ActivityData {
  return {
    id: row.id, userId: row.user_id, name: row.name, icon: row.icon,
    type: row.type, isSystem: row.is_system, createdAt: new Date(row.created_at),
  }
}

function toRow(data: ActivityData) {
  return {
    id: data.id, user_id: data.userId, name: data.name, icon: data.icon,
    type: data.type, is_system: data.isSystem, created_at: data.createdAt.toISOString(),
  }
}

export class SupabaseActivityRepository implements ActivityRepository {
  async getAll(userId: UserId): Promise<ActivityData[]> {
    const { data, error } = await supabase.from('activities').select('*').eq('user_id', userId)
    if (error) throw error
    return (data ?? []).map(toData)
  }

  async getById(id: ActivityId): Promise<ActivityData | null> {
    const { data, error } = await supabase.from('activities').select('*').eq('id', id).maybeSingle()
    if (error) throw error
    return data ? toData(data) : null
  }

  async save(activity: ActivityData): Promise<void> {
    const { error } = await supabase.from('activities').upsert(toRow(activity))
    if (error) throw error
  }

  async delete(id: ActivityId): Promise<void> {
    const { error } = await supabase.from('activities').delete().eq('id', id)
    if (error) throw error
  }
}
