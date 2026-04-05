import { useState, useEffect, useCallback, createContext, useContext } from 'react'
import { useAuth } from './use-auth'
import { supabase } from '@/infrastructure/supabase/client'

interface UserSettingsContextValue {
  welcomeSeen: boolean | null
  loading: boolean
  markWelcomeSeen: () => Promise<void>
}

const UserSettingsContext = createContext<UserSettingsContextValue | null>(null)

export function UserSettingsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [welcomeSeen, setWelcomeSeen] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) { setLoading(false); return }

    supabase
      .from('user_settings')
      .select('welcome_seen')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        setWelcomeSeen(data?.welcome_seen ?? false)
        setLoading(false)
      })
  }, [user])

  const markWelcomeSeen = useCallback(async () => {
    if (!user) return
    await supabase.from('user_settings').upsert({ user_id: user.id, welcome_seen: true })
    setWelcomeSeen(true)
  }, [user])

  return (
    <UserSettingsContext.Provider value={{ welcomeSeen, loading, markWelcomeSeen }}>
      {children}
    </UserSettingsContext.Provider>
  )
}

export function useUserSettings() {
  const ctx = useContext(UserSettingsContext)
  if (!ctx) throw new Error('useUserSettings must be inside UserSettingsProvider')
  return ctx
}
