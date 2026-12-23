import { useCallback, useEffect, useState } from 'react'
import { useRepositories } from '@/presentation/providers/app-provider'

export function useConnectionStatus() {
  const { syncWorker, connectionMonitor, localStore } = useRepositories()
  const [online, setOnline] = useState(connectionMonitor.isOnline())
  const [syncFailed, setSyncFailed] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const [failedCount, setFailedCount] = useState(0)

  useEffect(() => {
    return connectionMonitor.subscribe(setOnline)
  }, [connectionMonitor])

  const refreshStatus = useCallback(async () => {
    const [failed, count, quarantined] = await Promise.all([
      syncWorker.getSyncFailed(),
      syncWorker.getPendingCount(),
      syncWorker.getFailedCount(),
    ])
    setSyncFailed(failed)
    setPendingCount(count)
    setFailedCount(quarantined)
  }, [syncWorker])

  useEffect(() => {
    let mounted = true
    const tick = async () => {
      if (!mounted) return
      try {
        const [failed, count, quarantined] = await Promise.all([
          syncWorker.getSyncFailed(),
          syncWorker.getPendingCount(),
          syncWorker.getFailedCount(),
        ])
        if (!mounted) return
        setSyncFailed(failed)
        setPendingCount(count)
        setFailedCount(quarantined)
      } catch {
        // Ignore transient reads during teardown
      }
    }
    void tick()
    const unsubscribe = localStore.subscribe((store) => {
      if (store === 'pending_writes' || store === 'meta' || store === '*') {
        void tick()
      }
    })
    const id = window.setInterval(tick, 5000)
    return () => {
      mounted = false
      unsubscribe()
      clearInterval(id)
    }
  }, [syncWorker, localStore])

  const retrySync = useCallback(async () => {
    await syncWorker.retryFailed()
    await refreshStatus()
  }, [syncWorker, refreshStatus])

  return { online, syncFailed, pendingCount, failedCount, retrySync }
}
