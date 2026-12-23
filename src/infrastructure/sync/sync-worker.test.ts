import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { SyncWorker, DispatcherMap } from './sync-worker'
import { LocalStore } from '@/infrastructure/local/local-store'
import { DB_NAME } from '@/infrastructure/local/schema'
import { createPendingWrite } from './pending-write'

function deleteDb(): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    req.onblocked = () => resolve()
  })
}

describe('SyncWorker', () => {
  let store: LocalStore
  let worker: SyncWorker
  let dispatchers: DispatcherMap

  beforeEach(async () => {
    await deleteDb()
    store = new LocalStore()
    await store.open()
    dispatchers = {
      'session.save': vi.fn().mockResolvedValue(undefined),
      'session.delete': vi.fn().mockResolvedValue(undefined),
    }
    worker = new SyncWorker(store, dispatchers)
  })

  afterEach(() => {
    store.close()
  })

  it('flush отправляет pending_writes в порядке createdAt и удаляет успешные', async () => {
    const pw1 = { ...createPendingWrite('session.save', { id: 's1' }), createdAt: 1000 }
    const pw2 = { ...createPendingWrite('session.save', { id: 's2' }), createdAt: 2000 }
    // Намеренно кладём в обратном порядке — worker должен отсортировать по createdAt
    await store.put('pending_writes', pw2)
    await store.put('pending_writes', pw1)

    await worker.flush()

    expect(dispatchers['session.save']).toHaveBeenCalledTimes(2)
    expect(dispatchers['session.save']).toHaveBeenNthCalledWith(1, { id: 's1' })
    expect(dispatchers['session.save']).toHaveBeenNthCalledWith(2, { id: 's2' })
    expect(await store.getAll('pending_writes')).toEqual([])
  })

  it('при ошибке инкрементирует retries и не удаляет', async () => {
    dispatchers['session.save'] = vi.fn().mockRejectedValue(new Error('network'))
    worker = new SyncWorker(store, dispatchers)
    const pw = createPendingWrite('session.save', { id: 's1' })
    await store.put('pending_writes', pw)

    await worker.flush()

    const remaining = await store.getAll('pending_writes')
    expect(remaining).toHaveLength(1)
    expect(remaining[0].retries).toBe(1)
    expect(remaining[0].lastError).toContain('network')
  })

  it('после 3 фейлов выставляет syncFailed=true в meta', async () => {
    dispatchers['session.save'] = vi.fn().mockRejectedValue(new Error('boom'))
    worker = new SyncWorker(store, dispatchers)
    const pw = { ...createPendingWrite('session.save', { id: 's1' }), retries: 2 }
    await store.put('pending_writes', pw)

    await worker.flush()

    const meta = await store.get('meta', 'syncFailed')
    expect(meta?.value).toBe(true)
  })

  it('после успешного синка сбрасывает syncFailed', async () => {
    await store.put('meta', { key: 'syncFailed', value: true })
    const pw = createPendingWrite('session.save', { id: 's1' })
    await store.put('pending_writes', pw)

    await worker.flush()

    const meta = await store.get('meta', 'syncFailed')
    expect(meta?.value).toBe(false)
  })

  it('flush re-entrant — два параллельных вызова не дублируют отправки', async () => {
    const pw = createPendingWrite('session.save', { id: 's1' })
    await store.put('pending_writes', pw)

    await Promise.all([worker.flush(), worker.flush()])

    expect(dispatchers['session.save']).toHaveBeenCalledTimes(1)
  })

  it('неизвестный тип в pending_writes не падает, лишь логирует', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    // book.delete отсутствует в dispatchers (там только session.save и session.delete)
    const pw = createPendingWrite('book.delete', 'b1')
    await store.put('pending_writes', pw)

    await worker.flush()

    // запись остаётся в очереди (не диспатчилась)
    const remaining = await store.getAll('pending_writes')
    expect(remaining).toHaveLength(1)
    expect(warnSpy).toHaveBeenCalled()
    warnSpy.mockRestore()
  })

  it('останавливается на первом фейле — следующие не пробует в этом flush', async () => {
    dispatchers['session.save'] = vi.fn()
      .mockRejectedValueOnce(new Error('first fail'))
      .mockResolvedValue(undefined)
    worker = new SyncWorker(store, dispatchers)
    const pw1 = { ...createPendingWrite('session.save', { id: 's1' }), createdAt: 1000 }
    const pw2 = { ...createPendingWrite('session.save', { id: 's2' }), createdAt: 2000 }
    await store.put('pending_writes', pw1)
    await store.put('pending_writes', pw2)

    await worker.flush()

    expect(dispatchers['session.save']).toHaveBeenCalledTimes(1)
    const remaining = await store.getAll('pending_writes')
    expect(remaining).toHaveLength(2)
  })

  it('getSyncFailed возвращает текущее значение', async () => {
    expect(await worker.getSyncFailed()).toBe(false)
    await store.put('meta', { key: 'syncFailed', value: true })
    expect(await worker.getSyncFailed()).toBe(true)
  })

  it('getPendingCount возвращает количество', async () => {
    expect(await worker.getPendingCount()).toBe(0)
    await store.put('pending_writes', createPendingWrite('session.save', {}))
    await store.put('pending_writes', createPendingWrite('session.save', {}))
    expect(await worker.getPendingCount()).toBe(2)
  })

  it('в офлайне не отправляет запросы и не увеличивает retries / syncFailed', async () => {
    const saveMock = vi.fn().mockResolvedValue(undefined)
    worker = new SyncWorker(store, { 'session.save': saveMock }, { isOnline: () => false })
    await store.put('pending_writes', createPendingWrite('session.save', { id: 's1' }))

    await worker.flush()

    expect(saveMock).not.toHaveBeenCalled()
    const remaining = await store.getAll('pending_writes')
    expect(remaining).toHaveLength(1)
    expect(remaining[0].retries).toBe(0)
    expect(await worker.getSyncFailed()).toBe(false)
  })

  it('карантин: одна битая запись (retries >= 3) не блокирует новые записи', async () => {
    const saveMock = vi.fn().mockResolvedValue(undefined)
    worker = new SyncWorker(store, { 'session.save': saveMock })
    const bad = { ...createPendingWrite('session.save', { id: 'bad' }), createdAt: 1000, retries: 3, lastError: '409 conflict' }
    const good = { ...createPendingWrite('session.save', { id: 'good' }), createdAt: 2000 }
    await store.put('pending_writes', bad)
    await store.put('pending_writes', good)

    await worker.flush()

    expect(saveMock).toHaveBeenCalledTimes(1)
    expect(saveMock).toHaveBeenCalledWith({ id: 'good' })
    const remaining = await store.getAll('pending_writes')
    expect(remaining).toHaveLength(1)
    expect(remaining[0].id).toBe(bad.id)
    expect(await worker.getFailedCount()).toBe(1)
    expect(await worker.getSyncFailed()).toBe(true)
  })

  it('retryFailed сбрасывает карантин и повторно отправляет запись', async () => {
    const saveMock = vi.fn().mockResolvedValue(undefined)
    worker = new SyncWorker(store, { 'session.save': saveMock })
    const bad = { ...createPendingWrite('session.save', { id: 'retry-me' }), retries: 3, lastError: 'err' }
    await store.put('pending_writes', bad)
    await store.put('meta', { key: 'syncFailed', value: true })

    await worker.retryFailed()

    expect(saveMock).toHaveBeenCalledWith({ id: 'retry-me' })
    expect(await store.getAll('pending_writes')).toEqual([])
    expect(await worker.getFailedCount()).toBe(0)
    expect(await worker.getSyncFailed()).toBe(false)
  })
})
