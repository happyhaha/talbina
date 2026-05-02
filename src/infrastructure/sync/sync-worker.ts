import { LocalStore } from '@/infrastructure/local/local-store'
import { PendingWriteRecord, PendingWriteType } from '@/infrastructure/local/schema'

export type Dispatcher = (payload: unknown) => Promise<void>
export type DispatcherMap = Partial<Record<PendingWriteType, Dispatcher>>

const MAX_RETRIES = 3

export class SyncWorker {
  private flushing = false

  constructor(
    private store: LocalStore,
    private dispatchers: DispatcherMap,
  ) {}

  async flush(): Promise<void> {
    if (this.flushing) return
    this.flushing = true
    try {
      const pending = await this.store.getAll('pending_writes')
      pending.sort((a, b) => a.createdAt - b.createdAt)

      let anyFailed = false
      let anyProcessed = false

      for (const record of pending) {
        const dispatcher = this.dispatchers[record.type]
        if (!dispatcher) {
          console.warn(`SyncWorker: unknown type ${record.type}`)
          continue
        }
        try {
          await dispatcher(record.payload)
          await this.store.delete('pending_writes', record.id)
          anyProcessed = true
        } catch (err) {
          anyFailed = true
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

      if (anyProcessed && !anyFailed) {
        await this.setSyncFailed(false)
      }
    } finally {
      this.flushing = false
    }
  }

  private async setSyncFailed(value: boolean): Promise<void> {
    await this.store.put('meta', { key: 'syncFailed', value })
  }

  async getSyncFailed(): Promise<boolean> {
    const m = await this.store.get('meta', 'syncFailed')
    return m?.value === true
  }

  async getPendingCount(): Promise<number> {
    const all = await this.store.getAll('pending_writes')
    return all.length
  }
}
