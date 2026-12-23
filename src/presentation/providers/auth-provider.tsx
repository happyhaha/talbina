import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '@/infrastructure/supabase/client'
import type { User } from '@supabase/supabase-js'

const CACHED_USER_KEY = 'talbina.cached_user'

interface CachedUserSnapshot {
  id: string
  email?: string
}

function readCachedUser(): User | null {
  try {
    const raw = window.localStorage.getItem(CACHED_USER_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CachedUserSnapshot | null
    if (!parsed || typeof parsed.id !== 'string' || !parsed.id) return null
    return {
      id: parsed.id,
      email: typeof parsed.email === 'string' ? parsed.email : undefined,
      app_metadata: {},
      user_metadata: {},
      aud: 'authenticated',
      created_at: '',
    } as User
  } catch {
    return null
  }
}

function writeCachedUser(user: User | null): void {
  try {
    if (!user) {
      window.localStorage.removeItem(CACHED_USER_KEY)
      return
    }
    const snapshot: CachedUserSnapshot = { id: user.id, email: user.email }
    window.localStorage.setItem(CACHED_USER_KEY, JSON.stringify(snapshot))
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

interface AuthContextValue {
  user: User | null
  loading: boolean
  signUp: (email: string, password: string) => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const explicitSignOutRef = useRef(false)

  useEffect(() => {
    let active = true

    supabase.auth
      .getSession()
      .then(({ data: { session }, error }) => {
        if (!active) return
        if (session?.user) {
          writeCachedUser(session.user)
          setUser(session.user)
          setLoading(false)
          return
        }
        const cached = readCachedUser()
        if ((error || !navigator.onLine) && cached) {
          setUser(cached)
        } else {
          writeCachedUser(null)
          setUser(null)
        }
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        const cached = readCachedUser()
        setUser(cached)
        setLoading(false)
      })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return
      if (session?.user) {
        explicitSignOutRef.current = false
        writeCachedUser(session.user)
        setUser(session.user)
        setLoading(false)
        return
      }
      if (event === 'SIGNED_OUT') {
        if (explicitSignOutRef.current || navigator.onLine) {
          writeCachedUser(null)
          setUser(null)
          explicitSignOutRef.current = false
        } else {
          const cached = readCachedUser()
          if (cached) setUser(cached)
        }
        setLoading(false)
        return
      }
      if (navigator.onLine) {
        writeCachedUser(null)
        setUser(null)
      }
      setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const signUp = useCallback(async (email: string, password: string) => {
    explicitSignOutRef.current = false
    const { data, error } = await supabase.auth.signUp({ email, password })
    if (error) throw error
    if (data?.user) {
      writeCachedUser(data.user)
      setUser(data.user)
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    explicitSignOutRef.current = false
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    if (data?.user) {
      writeCachedUser(data.user)
      setUser(data.user)
    }
  }, [])

  const signOut = useCallback(async () => {
    explicitSignOutRef.current = true
    writeCachedUser(null)
    setUser(null)
    try {
      if (navigator.onLine) {
        const { error } = await supabase.auth.signOut()
        if (error) {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
        }
      } else {
        await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
      }
    } catch {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
    } finally {
      queueMicrotask(() => {
        explicitSignOutRef.current = false
      })
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be inside AuthProvider')
  return ctx
}
