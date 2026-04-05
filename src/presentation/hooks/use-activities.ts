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

  const refresh = useCallback(async () => {
    if (!user) return
    const data = await activityRepo.getAll(user.id)
    setActivities(data)
    setLoading(false)
  }, [user, activityRepo])

  useEffect(() => { refresh() }, [refresh])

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

  return { activities, loading, createActivity, addSystemActivity, refresh }
}
