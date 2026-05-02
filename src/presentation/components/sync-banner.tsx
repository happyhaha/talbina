import { useConnectionStatus } from '@/presentation/hooks/use-connection-status'

export function SyncBanner() {
  const { syncFailed } = useConnectionStatus()
  if (!syncFailed) return null

  return (
    <div className="fixed bottom-20 left-4 right-4 z-[55] pointer-events-none">
      <div className="max-w-md mx-auto bg-error-container text-on-error-container rounded-xl px-4 py-3 shadow-lg flex items-center gap-3 pointer-events-auto">
        <span className="material-symbols-outlined text-base shrink-0">cloud_off</span>
        <span className="text-sm font-medium">Не удалось сохранить — проверьте интернет</span>
      </div>
    </div>
  )
}
