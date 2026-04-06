import { useState, useEffect, useCallback, createContext, useContext } from 'react'
import { useAuth } from './use-auth'
import { supabase } from '@/infrastructure/supabase/client'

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
  const [welcomeSeen, setWelcomeSeen] = useState<boolean | null>(null)
  const [dismissedHints, setDismissedHints] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) { setLoading(false); return }

    supabase
      .from('user_settings')
      .select('welcome_seen, dismissed_hints')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        setWelcomeSeen(data?.welcome_seen ?? false)
        setDismissedHints(data?.dismissed_hints ?? [])
        setLoading(false)
      })
  }, [user])

  const markWelcomeSeen = useCallback(async () => {
    if (!user) return
    await supabase.from('user_settings').upsert({ user_id: user.id, welcome_seen: true })
    setWelcomeSeen(true)
  }, [user])

  const dismissHint = useCallback(async (hintId: string) => {
    if (!user) return
    const updated = [...dismissedHints, hintId]
    setDismissedHints(updated)
    await supabase.from('user_settings').upsert({
      user_id: user.id,
      welcome_seen: welcomeSeen ?? true,
      dismissed_hints: updated,
    })
  }, [user, dismissedHints, welcomeSeen])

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
