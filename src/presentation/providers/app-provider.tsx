import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { SupabaseActivityRepository } from '@/infrastructure/supabase/supabase-activity-repository'
import { SupabaseSessionRepository } from '@/infrastructure/supabase/supabase-session-repository'
import { SupabaseBookRepository } from '@/infrastructure/supabase/supabase-book-repository'
import { SupabaseUserSettingsRepository } from '@/infrastructure/supabase/supabase-user-settings-repository'
import { OfflineActivityRepository } from '@/infrastructure/offline/offline-activity-repository'
import { OfflineSessionRepository } from '@/infrastructure/offline/offline-session-repository'
import { OfflineBookRepository } from '@/infrastructure/offline/offline-book-repository'
import { OfflineUserSettingsRepository } from '@/infrastructure/offline/offline-user-settings-repository'
import { LocalStore } from '@/infrastructure/local/local-store'
import { SyncWorker } from '@/infrastructure/sync/sync-worker'
import { ConnectionMonitor } from '@/infrastructure/sync/connection-monitor'
import { createDispatchers } from '@/infrastructure/sync/dispatchers'
import { bootstrapPull } from '@/infrastructure/sync/bootstrap-pull'
import { purgeExpiredTrashUseCase } from '@/application/usecases/manage-book'
import { ActivityRepository } from '@/application/ports/activity-repository'
import { SessionRepository } from '@/application/ports/session-repository'
import { BookRepository } from '@/application/ports/book-repository'
import { UserSettingsRepository } from '@/application/ports/user-settings-repository'
import { useAuth } from '@/presentation/providers/auth-provider'

interface RemoteRepositories {
  sessionRepo: SessionRepository
  bookRepo: BookRepository
  activityRepo: ActivityRepository
  userSettingsRepo: UserSettingsRepository
}

interface Repositories {
  activityRepo: ActivityRepository
  sessionRepo: SessionRepository
  bookRepo: BookRepository
  userSettingsRepo: UserSettingsRepository
  syncWorker: SyncWorker
  localStore: LocalStore
  connectionMonitor: ConnectionMonitor
  remoteRepos: RemoteRepositories
  bootstrapDone: boolean
  syncNow: () => Promise<void>
}

const RepoContext = createContext<Repositories | null>(null)

const FLUSH_INTERVAL_MS = 30_000

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [repos, setRepos] = useState<Omit<Repositories, 'bootstrapDone' | 'syncNow'> | null>(null)
  const [bootstrapDone, setBootstrapDone] = useState(false)
  const [initError, setInitError] = useState(false)
  const [initAttempt, setInitAttempt] = useState(0)
  const { user } = useAuth()
  const userIdRef = useRef<string | null>(user?.id ?? null)
  const syncInFlightRef = useRef<Promise<void> | null>(null)

  useEffect(() => {
    userIdRef.current = user?.id ?? null
  }, [user?.id])

  const runSync = useCallback(async (
    targetRepos: Omit<Repositories, 'bootstrapDone' | 'syncNow'>,
    targetUserId: string,
  ): Promise<void> => {
    if (syncInFlightRef.current) {
      return syncInFlightRef.current
    }
    const task = (async () => {
      if (!targetRepos.connectionMonitor.isOnline()) {
        setBootstrapDone(true)
        return
      }
      try {
        // Strict ordering: always flush local pending writes BEFORE pulling remote state
        await targetRepos.syncWorker.flush()
        await bootstrapPull(targetRepos.localStore, targetRepos.remoteRepos, targetUserId)
        try {
          await purgeExpiredTrashUseCase(targetRepos.bookRepo, targetUserId)
        } catch (purgeErr) {
          console.error('Trash purge failed:', purgeErr)
        }
      } catch (err) {
        console.error('Sync failed:', err)
      } finally {
        setBootstrapDone(true)
      }
    })()
    syncInFlightRef.current = task
    try {
      await task
    } finally {
      syncInFlightRef.current = null
    }
  }, [])

  const syncNow = useCallback(async () => {
    const uid = userIdRef.current
    if (!repos || !uid) return
    await runSync(repos, uid)
  }, [repos, runSync])

  useEffect(() => {
    let cancelled = false
    let cleanup: (() => void) | null = null

    const init = async () => {
      setInitError(false)
      try {
        const store = new LocalStore()
        await store.open()

        const supabaseSession = new SupabaseSessionRepository()
        const supabaseBook = new SupabaseBookRepository()
        const supabaseActivity = new SupabaseActivityRepository()
        const supabaseUserSettings = new SupabaseUserSettingsRepository()

        const remoteRepos: RemoteRepositories = {
          sessionRepo: supabaseSession,
          bookRepo: supabaseBook,
          activityRepo: supabaseActivity,
          userSettingsRepo: supabaseUserSettings,
        }

        const dispatchers = createDispatchers(remoteRepos)

        const monitor = new ConnectionMonitor()
        monitor.start()

        const syncWorker = new SyncWorker(store, dispatchers, {
          isOnline: () => monitor.isOnline(),
        })

        const offlineSession = new OfflineSessionRepository(store, syncWorker)
        const offlineBook = new OfflineBookRepository(store, syncWorker)
        const offlineActivity = new OfflineActivityRepository(store, syncWorker)
        const offlineUserSettings = new OfflineUserSettingsRepository(store, syncWorker)

        const createdRepos: Omit<Repositories, 'bootstrapDone' | 'syncNow'> = {
          sessionRepo: offlineSession,
          bookRepo: offlineBook,
          activityRepo: offlineActivity,
          userSettingsRepo: offlineUserSettings,
          syncWorker,
          localStore: store,
          connectionMonitor: monitor,
          remoteRepos,
        }

        const unsubscribe = monitor.subscribe((online) => {
          if (online) {
            const uid = userIdRef.current
            if (uid) {
              void runSync(createdRepos, uid)
            } else {
              void syncWorker.flush()
            }
          }
        })

        const interval = window.setInterval(() => {
          if (monitor.isOnline()) void syncWorker.flush()
        }, FLUSH_INTERVAL_MS)

        cleanup = () => {
          clearInterval(interval)
          unsubscribe()
          monitor.stop()
          store.close()
        }

        if (cancelled) {
          cleanup()
          return
        }

        setRepos(createdRepos)
      } catch (err) {
        console.error('App initialization failed:', err)
        if (!cancelled) {
          setInitError(true)
        }
      }
    }

    void init()
    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [runSync, initAttempt])

  useEffect(() => {
    if (!repos) return
    if (!user) {
      setBootstrapDone(true)
      return
    }
    setBootstrapDone(false)
    void runSync(repos, user.id)
  }, [user?.id, repos, runSync])

  if (initError) {
    return (
      <main className="min-h-screen bg-surface text-on-surface flex items-center justify-center px-6">
        <div className="max-w-sm w-full bg-surface-container-lowest rounded-2xl border border-outline-variant/20 p-6 text-center space-y-4 shadow-sm">
          <h1 className="font-headline text-xl font-bold text-on-surface">
            Не удалось открыть память приложения
          </h1>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            Браузер не дал доступ к локальному хранилищу. Возможно, включён приватный режим или закончилось свободное место на устройстве.
          </p>
          <button
            type="button"
            onClick={() => setInitAttempt((n) => n + 1)}
            className="w-full py-3 rounded-xl bg-primary text-on-primary font-semibold text-sm active:scale-[0.98] transition-all"
          >
            Повторить
          </button>
        </div>
      </main>
    )
  }

  if (!repos) return null
  return (
    <RepoContext.Provider value={{ ...repos, bootstrapDone, syncNow }}>
      {children}
    </RepoContext.Provider>
  )
}

export function useRepositories(): Repositories {
  const ctx = useContext(RepoContext)
  if (!ctx) throw new Error('useRepositories must be inside AppProvider')
  return ctx
}
