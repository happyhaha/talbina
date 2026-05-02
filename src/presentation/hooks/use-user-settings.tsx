import { useState, useEffect, useCallback, createContext, useContext } from 'react'
import { useAuth } from './use-auth'
import { useRepositories } from '@/presentation/providers/app-provider'
import { UserSettingsData } from '@/domain/types'

interface UserSettingsContextValue {
  welcomeSeen: boolean | null
  dismissedHints: string[]
  loading: boolean
  markWelcomeSeen: () => Promise<void>
  dismissHint: (hintId: string) => Promise<void>
  isHintDismissed: (hintId: string) => boolean
}

const UserSettingsContext = createContext<UserSettingsContextValue | null>(null)

export function UserSettingsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const { userSettingsRepo, remoteRepos, localStore, connectionMonitor } = useRepositories()
  const [welcomeSeen, setWelcomeSeen] = useState<boolean | null>(null)
  const [dismissedHints, setDismissedHints] = useState<string[]>([])
  const [createdAt, setCreatedAt] = useState<Date | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) { setLoading(false); return }
    let cancelled = false

    const apply = (settings: UserSettingsData | null) => {
      if (cancelled) return
      if (settings) {
        setWelcomeSeen(settings.welcomeSeen)
        setDismissedHints(settings.dismissedHints)
        setCreatedAt(settings.createdAt)
      } else {
        setWelcomeSeen(false)
        setDismissedHints([])
        setCreatedAt(null)
      }
      setLoading(false)
    }

    const load = async () => {
      const local = await userSettingsRepo.get(user.id)
      if (cancelled) return
      if (local) {
        apply(local)
        return
      }
      if (!connectionMonitor.isOnline()) {
        apply(null)
        return
      }
      try {
        const remote = await remoteRepos.userSettingsRepo.get(user.id)
        if (cancelled) return
        if (remote) {
          await localStore.put('user_settings', remote)
        }
        apply(remote)
      } catch {
        apply(null)
      }
    }

    void load()
    return () => { cancelled = true }
  }, [user, userSettingsRepo, remoteRepos, localStore, connectionMonitor])

  const markWelcomeSeen = useCallback(async () => {
    if (!user) return
    const now = new Date()
    const settings: UserSettingsData = {
      userId: user.id,
      welcomeSeen: true,
      dismissedHints,
      createdAt: createdAt ?? now,
      updatedAt: now,
    }
    setWelcomeSeen(true)
    if (!createdAt) setCreatedAt(now)
    await userSettingsRepo.save(settings)
  }, [user, dismissedHints, createdAt, userSettingsRepo])

  const dismissHint = useCallback(async (hintId: string) => {
    if (!user) return
    if (dismissedHints.includes(hintId)) return
    const now = new Date()
    const updated = [...dismissedHints, hintId]
    const settings: UserSettingsData = {
      userId: user.id,
      welcomeSeen: welcomeSeen ?? true,
      dismissedHints: updated,
      createdAt: createdAt ?? now,
      updatedAt: now,
    }
    setDismissedHints(updated)
    if (!createdAt) setCreatedAt(now)
    await userSettingsRepo.save(settings)
  }, [user, dismissedHints, welcomeSeen, createdAt, userSettingsRepo])

  const isHintDismissed = useCallback((hintId: string) => {
    return dismissedHints.includes(hintId)
  }, [dismissedHints])

  return (
    <UserSettingsContext.Provider value={{ welcomeSeen, dismissedHints, loading, markWelcomeSeen, dismissHint, isHintDismissed }}>
      {children}
    </UserSettingsContext.Provider>
  )
}

export function useUserSettings() {
  const ctx = useContext(UserSettingsContext)
  if (!ctx) throw new Error('useUserSettings must be inside UserSettingsProvider')
  return ctx
}
