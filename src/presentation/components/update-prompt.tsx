import { useRegisterSW } from 'virtual:pwa-register/react'

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      setInterval(() => registration.update(), 10 * 1000)
    },
  })

  if (!needRefresh) return null

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 flex items-center justify-between gap-3 bg-inverse-surface text-inverse-on-surface rounded-xl px-4 py-3 shadow-lg max-w-md mx-auto">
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
