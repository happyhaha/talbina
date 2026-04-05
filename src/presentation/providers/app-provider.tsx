import { createContext, useContext, useMemo } from 'react'
import { LocalActivityRepository } from '@/infrastructure/storage/local-activity-repository'
import { LocalSessionRepository } from '@/infrastructure/storage/local-session-repository'
import { LocalBookRepository } from '@/infrastructure/storage/local-book-repository'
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
    activityRepo: new LocalActivityRepository(),
    sessionRepo: new LocalSessionRepository(),
    bookRepo: new LocalBookRepository(),
  }), [])

  return <RepoContext.Provider value={repos}>{children}</RepoContext.Provider>
}

export function useRepositories(): Repositories {
  const ctx = useContext(RepoContext)
  if (!ctx) throw new Error('useRepositories must be inside AppProvider')
  return ctx
}
