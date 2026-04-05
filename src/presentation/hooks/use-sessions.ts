import { useCallback } from 'react'
import { SessionData } from '@/domain/types'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useAuth } from './use-auth'

export function useSessions() {
  const { user } = useAuth()
  const { sessionRepo } = useRepositories()

  const getByDateRange = useCallback(async (from: string, to: string): Promise<SessionData[]> => {
    if (!user) return []
    return sessionRepo.getByDateRange(user.id, from, to)
  }, [user, sessionRepo])

  const getByActivity = useCallback(async (activityId: string, from: string, to: string): Promise<SessionData[]> => {
    return sessionRepo.getByActivity(activityId, from, to)
  }, [sessionRepo])

  return { getByDateRange, getByActivity }
}
