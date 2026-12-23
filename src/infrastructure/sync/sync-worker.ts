import { LocalStore } from '@/infrastructure/local/local-store'
import { PendingWriteRecord, PendingWriteType } from '@/infrastructure/local/schema'

export type Dispatcher = (payload: unknown) => Promise<void>
export type DispatcherMap = Partial<Record<PendingWriteType, Dispatcher>>

const MAX_RETRIES = 3

export interface SyncWorkerOptions {
  isOnline?: () => boolean
}

export class SyncWorker {
  private flushing = false
  private isOnline: () => boolean

  constructor(
    private store: LocalStore,
    private dispatchers: DispatcherMap,
    options: SyncWorkerOptions = {},
  ) {
    this.isOnline = options.isOnline ?? (() => true)
  }

  async flush(): Promise<void> {
    if (this.flushing) return
    if (!this.isOnline()) return
    this.flushing = true
    try {
      const pending = await this.store.getAll('pending_writes')
      pending.sort((a, b) => a.createdAt - b.createdAt)

      for (const record of pending) {
        if (record.retries >= MAX_RETRIES) {
          // Quarantined until user explicitly retries, so it never blocks newer writes
          continue
        }
        const dispatcher = this.dispatchers[record.type]
        if (!dispatcher) {
          console.warn(`SyncWorker: unknown type ${record.type}`)
          continue
        }
        try {
          await dispatcher(record.payload)
          await this.store.delete('pending_writes', record.id)
        } catch (err) {
          if (!this.isOnline()) {
            // Went offline mid-flush: keep record untouched without burning retries
            break
          }
          const updated: PendingWriteRecord = {
            ...record,
            retries: record.retries + 1,
            lastError: err instanceof Error ? err.message : String(err),
          }
          await this.store.put('pending_writes', updated)
          if (updated.retries >= MAX_RETRIES) {
            await this.setSyncFailed(true)
          }
          break
        }
      }

      const remaining = await this.store.getAll('pending_writes')
      const hasQuarantined = remaining.some((r) => r.retries >= MAX_RETRIES)
      await this.setSyncFailed(hasQuarantined)
    } finally {
      this.flushing = false
    }
  }

  async retryFailed(): Promise<void> {
    const pending = await this.store.getAll('pending_writes')
    for (const record of pending) {
      if (record.retries >= MAX_RETRIES) {
        await this.store.put('pending_writes', {
          ...record,
          retries: 0,
          lastError: null,
        })
      }
    }
    await this.setSyncFailed(false)
    await this.flush()
  }

  private async setSyncFailed(value: boolean): Promise<void> {
    await this.store.put('meta', { key: 'syncFailed', value })
  }

  async getSyncFailed(): Promise<boolean> {
    const m = await this.store.get('meta', 'syncFailed')
    return m?.value === true
  }

  async getFailedCount(): Promise<number> {
    const all = await this.store.getAll('pending_writes')
    return all.filter((r) => r.retries >= MAX_RETRIES).length
  }

  async getPendingCount(): Promise<number> {
    const all = await this.store.getAll('pending_writes')
    return all.length
  }
}
