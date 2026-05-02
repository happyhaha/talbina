import { UserSettingsRepository } from '@/application/ports/user-settings-repository'
import { UserSettingsData, UserId } from '@/domain/types'
import { supabase } from './client'

function toData(row: any): UserSettingsData {
  return {
    userId: row.user_id,
    welcomeSeen: row.welcome_seen ?? false,
    dismissedHints: row.dismissed_hints ?? [],
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  }
}

function toRow(data: UserSettingsData) {
  return {
    user_id: data.userId,
    welcome_seen: data.welcomeSeen,
    dismissed_hints: data.dismissedHints,
    created_at: data.createdAt.toISOString(),
    updated_at: data.updatedAt.toISOString(),
  }
}

export class SupabaseUserSettingsRepository implements UserSettingsRepository {
  async get(userId: UserId): Promise<UserSettingsData | null> {
    const { data, error } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()
    if (error) throw error
    return data ? toData(data) : null
  }

  async save(settings: UserSettingsData): Promise<void> {
    const { error } = await supabase.from('user_settings').upsert(toRow(settings))
    if (error) throw error
  }
}
