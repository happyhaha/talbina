import { PendingWriteRecord, PendingWriteType } from '@/infrastructure/local/schema'

export function createPendingWrite(
  type: PendingWriteType,
  payload: unknown
): PendingWriteRecord {
  return {
    id: crypto.randomUUID(),
    type,
    payload,
    createdAt: Date.now(),
    retries: 0,
    lastError: null,
  }
}

export function incrementRetry(
  record: PendingWriteRecord,
  error: string
): PendingWriteRecord {
  return { ...record, retries: record.retries + 1, lastError: error }
}
