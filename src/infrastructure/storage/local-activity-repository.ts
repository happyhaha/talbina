import { ActivityRepository } from '@/application/ports/activity-repository'
import { ActivityData, ActivityId, UserId } from '@/domain/types'
import { db } from './db'

function toData(record: any): ActivityData {
  return { ...record, createdAt: new Date(record.createdAt) }
}

function toRecord(data: ActivityData) {
  return { ...data, createdAt: data.createdAt.toISOString(), synced: false }
}

export class LocalActivityRepository implements ActivityRepository {
  async getAll(userId: UserId): Promise<ActivityData[]> {
    const records = await db.activities.where('userId').equals(userId).toArray()
    return records.map(toData)
  }

  async getById(id: ActivityId): Promise<ActivityData | null> {
    const record = await db.activities.get(id)
    return record ? toData(record) : null
  }

  async save(activity: ActivityData): Promise<void> {
    await db.activities.put(toRecord(activity))
  }

  async delete(id: ActivityId): Promise<void> {
    await db.activities.delete(id)
  }
}
