import { useEffect, useRef } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

const CHECK_THROTTLE_MS = 30 * 60 * 1000
const CHECK_INTERVAL_MS = 60 * 60 * 1000

export function UpdatePrompt() {
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null)
  const lastCheckRef = useRef(0)

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      registrationRef.current = registration ?? null
    },
  })

  useEffect(() => {
    const checkUpdate = () => {
      const registration = registrationRef.current
      if (!registration || !navigator.onLine) return
      const now = Date.now()
      if (now - lastCheckRef.current < CHECK_THROTTLE_MS) return
      lastCheckRef.current = now
      void registration.update().catch(() => {})
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkUpdate()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    const interval = window.setInterval(checkUpdate, CHECK_INTERVAL_MS)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      clearInterval(interval)
    }
  }, [])

  if (!needRefresh) return null

  return (
    <div
      className="fixed left-4 right-4 z-[70] flex items-center justify-between gap-3 bg-inverse-surface text-inverse-on-surface rounded-xl px-4 py-3 shadow-lg max-w-md mx-auto"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 4rem)' }}
    >
      <span className="text-sm font-medium">Доступно обновление</span>
      <button
        onClick={() => updateServiceWorker(true)}
        className="shrink-0 px-4 py-1.5 bg-inverse-primary text-on-surface font-semibold text-sm rounded-lg active:scale-95 transition-transform"
      >
        Обновить
      </button>
    </div>
  )
}
