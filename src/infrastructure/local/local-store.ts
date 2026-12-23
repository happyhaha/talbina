import { openDB, IDBPDatabase, IndexNames, StoreNames, StoreValue, StoreKey } from 'idb'
import { TalbinaSchema, DB_NAME, DB_VERSION } from './schema'

const ALL_STORES: StoreNames<TalbinaSchema>[] = [
  'activities',
  'sessions',
  'reading_details',
  'books',
  'pending_writes',
  'meta',
  'user_settings',
]

export type StoreChangeEvent = StoreNames<TalbinaSchema> | '*'
export type StoreChangeListener = (store: StoreChangeEvent) => void

export class LocalStore {
  private db: IDBPDatabase<TalbinaSchema> | null = null
  private listeners = new Set<StoreChangeListener>()

  subscribe(listener: StoreChangeListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private emit(store: StoreChangeEvent): void {
    this.listeners.forEach((listener) => {
      try {
        listener(store)
      } catch (err) {
        console.error('LocalStore listener failed:', err)
      }
    })
  }

  async open(): Promise<void> {
    this.db = await openDB<TalbinaSchema>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          const activities = db.createObjectStore('activities', { keyPath: 'id' })
          activities.createIndex('by-user', 'userId')

          const sessions = db.createObjectStore('sessions', { keyPath: 'id' })
          sessions.createIndex('by-user', 'userId')
          sessions.createIndex('by-activity', 'activityId')
          sessions.createIndex('by-date', 'date')

          db.createObjectStore('reading_details', { keyPath: 'sessionId' })

          const books = db.createObjectStore('books', { keyPath: 'id' })
          books.createIndex('by-user', 'userId')
          books.createIndex('by-status', 'status')

          const pendingWrites = db.createObjectStore('pending_writes', { keyPath: 'id' })
          pendingWrites.createIndex('by-created-at', 'createdAt')

          db.createObjectStore('meta', { keyPath: 'key' })
        }
        if (oldVersion < 2) {
          if (!db.objectStoreNames.contains('user_settings')) {
            db.createObjectStore('user_settings', { keyPath: 'userId' })
          }
        }
      },
    })
  }

  close(): void {
    this.db?.close()
    this.db = null
  }

  private requireDb(): IDBPDatabase<TalbinaSchema> {
    if (!this.db) throw new Error('LocalStore is not open')
    return this.db
  }

  async get<S extends StoreNames<TalbinaSchema>>(
    store: S,
    key: StoreKey<TalbinaSchema, S>,
  ): Promise<StoreValue<TalbinaSchema, S> | undefined> {
    return this.requireDb().get(store, key)
  }

  async getAll<S extends StoreNames<TalbinaSchema>>(
    store: S,
  ): Promise<StoreValue<TalbinaSchema, S>[]> {
    return this.requireDb().getAll(store)
  }

  async getByIndex<S extends StoreNames<TalbinaSchema>>(
    store: S,
    indexName: IndexNames<TalbinaSchema, S>,
    value: IDBValidKey,
  ): Promise<StoreValue<TalbinaSchema, S>[]> {
    return this.requireDb().getAllFromIndex(store, indexName, value as never)
  }

  async put<S extends StoreNames<TalbinaSchema>>(
    store: S,
    value: StoreValue<TalbinaSchema, S>,
  ): Promise<void> {
    await this.requireDb().put(store, value)
    this.emit(store)
  }

  async delete<S extends StoreNames<TalbinaSchema>>(
    store: S,
    key: StoreKey<TalbinaSchema, S>,
  ): Promise<void> {
    await this.requireDb().delete(store, key)
    this.emit(store)
  }

  async clear<S extends StoreNames<TalbinaSchema>>(store: S): Promise<void> {
    await this.requireDb().clear(store)
    this.emit(store)
  }

  async clearAll(): Promise<void> {
    const db = this.requireDb()
    const tx = db.transaction(ALL_STORES, 'readwrite')
    await Promise.all(ALL_STORES.map(name => tx.objectStore(name).clear()))
    await tx.done
    this.emit('*')
  }
}
