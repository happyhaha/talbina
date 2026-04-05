import { createContext, useContext, useMemo } from 'react'
import { SupabaseActivityRepository } from '@/infrastructure/supabase/supabase-activity-repository'
import { SupabaseSessionRepository } from '@/infrastructure/supabase/supabase-session-repository'
import { SupabaseBookRepository } from '@/infrastructure/supabase/supabase-book-repository'
import { ActivityRepository } from '@/application/ports/activity-repository'
import { SessionRepository } from '@/application/ports/session-repository'
import { BookRepository } from '@/application/ports/book-repository'

interface Repositories {
  activityRepo: ActivityRepository
  sessionRepo: SessionRepository
  bookRepo: BookRepository
}

const RepoContext = createContext<Repositories | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const repos = useMemo(() => ({
    activityRepo: new SupabaseActivityRepository(),
    sessionRepo: new SupabaseSessionRepository(),
    bookRepo: new SupabaseBookRepository(),
  }), [])

  return <RepoContext.Provider value={repos}>{children}</RepoContext.Provider>
}

export function useRepositories(): Repositories {
  const ctx = useContext(RepoContext)
  if (!ctx) throw new Error('useRepositories must be inside AppProvider')
  return ctx
}
