import { useState, useEffect, useCallback } from 'react'
import { ActivityData } from '@/domain/types'
import { useRepositories } from '@/presentation/providers/app-provider'
import { useAuth } from './use-auth'
import { createActivityUseCase } from '@/application/usecases/create-activity'
import { addSystemActivityUseCase } from '@/application/usecases/add-system-activity'

export function useActivities() {
  const { user } = useAuth()
  const { activityRepo } = useRepositories()
  const [activities, setActivities] = useState<ActivityData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const refresh = useCallback(async () => {
    if (!user) return
    try {
      const data = await activityRepo.getAll(user.id)
      setActivities(data)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e : new Error('Failed to load activities'))
    } finally {
      setLoading(false)
    }
  }, [user, activityRepo])

  useEffect(() => { refresh() }, [refresh])

  // Автоматически создаём активность "Чтение" если её нет
  useEffect(() => {
    if (loading || !user) return
    const hasReading = activities.some((a) => a.type === 'reading')
    if (!hasReading) {
      addSystemActivityUseCase(activityRepo, user.id, 'Чтение').then(refresh).catch(() => {})
    }
  }, [loading, user, activities, activityRepo, refresh])

  const createActivity = useCallback(async (name: string, icon: string) => {
    if (!user) return
    await createActivityUseCase(activityRepo, { userId: user.id, name, icon })
    await refresh()
  }, [user, activityRepo, refresh])

  const addSystemActivity = useCallback(async (systemName: string) => {
    if (!user) return
    await addSystemActivityUseCase(activityRepo, user.id, systemName)
    await refresh()
  }, [user, activityRepo, refresh])

  const archiveActivity = useCallback(async (id: string) => {
    await activityRepo.archive(id)
    await refresh()
  }, [activityRepo, refresh])

  const unarchiveActivity = useCallback(async (id: string) => {
    await activityRepo.unarchive(id)
    await refresh()
  }, [activityRepo, refresh])

  const activeActivities = activities.filter((a) => !a.archivedAt)
  const archivedActivities = activities.filter((a) => a.archivedAt)

  return { activities, activeActivities, archivedActivities, loading, error, createActivity, addSystemActivity, archiveActivity, unarchiveActivity, refresh }
}
