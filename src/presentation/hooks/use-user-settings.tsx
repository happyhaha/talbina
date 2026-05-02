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
  const { userSettingsRepo } = useRepositories()
  const [welcomeSeen, setWelcomeSeen] = useState<boolean | null>(null)
  const [dismissedHints, setDismissedHints] = useState<string[]>([])
  const [createdAt, setCreatedAt] = useState<Date | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) { setLoading(false); return }
    let cancelled = false
    void userSettingsRepo.get(user.id).then((settings) => {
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
    }).catch(() => {
      if (cancelled) return
      setWelcomeSeen(false)
      setDismissedHints([])
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [user, userSettingsRepo])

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
