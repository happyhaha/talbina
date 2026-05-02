import { useEffect, useState } from 'react'
import { useRepositories } from '@/presentation/providers/app-provider'

export function useConnectionStatus() {
  const { syncWorker, connectionMonitor } = useRepositories()
  const [online, setOnline] = useState(connectionMonitor.isOnline())
  const [syncFailed, setSyncFailed] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)

  useEffect(() => {
    return connectionMonitor.subscribe(setOnline)
  }, [connectionMonitor])

  useEffect(() => {
    let mounted = true
    const tick = async () => {
      if (!mounted) return
      const [failed, count] = await Promise.all([
        syncWorker.getSyncFailed(),
        syncWorker.getPendingCount(),
      ])
      if (!mounted) return
      setSyncFailed(failed)
      setPendingCount(count)
    }
    void tick()
    const id = window.setInterval(tick, 5000)
    return () => {
      mounted = false
      clearInterval(id)
    }
  }, [syncWorker])

  return { online, syncFailed, pendingCount }
}
