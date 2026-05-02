import { createContext, useContext, useEffect, useState } from 'react'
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
}

const RepoContext = createContext<Repositories | null>(null)

const FLUSH_INTERVAL_MS = 30_000

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [repos, setRepos] = useState<Repositories | null>(null)
  const { user } = useAuth()

  useEffect(() => {
    let cancelled = false
    let cleanup: (() => void) | null = null

    const init = async () => {
      const store = new LocalStore()
      await store.open()

      const supabaseSession = new SupabaseSessionRepository()
      const supabaseBook = new SupabaseBookRepository()
      const supabaseActivity = new SupabaseActivityRepository()
      const supabaseUserSettings = new SupabaseUserSettingsRepository()

      const dispatchers = createDispatchers({
        sessionRepo: supabaseSession,
        bookRepo: supabaseBook,
        activityRepo: supabaseActivity,
        userSettingsRepo: supabaseUserSettings,
      })
      const syncWorker = new SyncWorker(store, dispatchers)

      const monitor = new ConnectionMonitor()
      monitor.start()
      const unsubscribe = monitor.subscribe((online) => {
        if (online) void syncWorker.flush()
      })

      const interval = window.setInterval(() => {
        if (monitor.isOnline()) void syncWorker.flush()
      }, FLUSH_INTERVAL_MS)

      const offlineSession = new OfflineSessionRepository(store, syncWorker)
      const offlineBook = new OfflineBookRepository(store, syncWorker)
      const offlineActivity = new OfflineActivityRepository(store, syncWorker)
      const offlineUserSettings = new OfflineUserSettingsRepository(store, syncWorker)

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

      setRepos({
        sessionRepo: offlineSession,
        bookRepo: offlineBook,
        activityRepo: offlineActivity,
        userSettingsRepo: offlineUserSettings,
        syncWorker,
        localStore: store,
        connectionMonitor: monitor,
        remoteRepos: {
          sessionRepo: supabaseSession,
          bookRepo: supabaseBook,
          activityRepo: supabaseActivity,
          userSettingsRepo: supabaseUserSettings,
        },
      })
    }

    void init()
    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [])

  useEffect(() => {
    if (!user || !repos) return
    bootstrapPull(repos.localStore, repos.remoteRepos, user.id).catch((err) => {
      console.error('Bootstrap pull failed:', err)
    })
  }, [user, repos])

  if (!repos) return null
  return <RepoContext.Provider value={repos}>{children}</RepoContext.Provider>
}

export function useRepositories(): Repositories {
  const ctx = useContext(RepoContext)
  if (!ctx) throw new Error('useRepositories must be inside AppProvider')
  return ctx
}
