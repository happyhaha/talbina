import { useEffect } from 'react'
import { startAutoSync, syncAll } from '@/infrastructure/sync/sync-engine'
import { useAuth } from './use-auth'

export function useSync() {
  const { user } = useAuth()

  useEffect(() => {
    if (!user) return
    syncAll()
    const stop = startAutoSync(30000)
    return stop
  }, [user])
}
