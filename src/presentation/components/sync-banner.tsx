import { useState } from 'react'
import { useConnectionStatus } from '@/presentation/hooks/use-connection-status'

function pluralizeRecords(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 19) return 'записей'
  if (mod10 === 1) return 'запись'
  if (mod10 >= 2 && mod10 <= 4) return 'записи'
  return 'записей'
}

export function SyncBanner() {
  const { online, syncFailed, pendingCount, retrySync } = useConnectionStatus()
  const [retrying, setRetrying] = useState(false)

  if (!online) {
    return (
      <div className="fixed bottom-20 left-4 right-4 z-[55] pointer-events-none">
        <div className="max-w-md mx-auto bg-surface-container-high text-on-surface-variant border border-outline-variant/20 rounded-xl px-4 py-3 shadow-md flex items-center gap-3 pointer-events-auto">
          <span className="material-symbols-outlined text-base shrink-0">cloud_off</span>
          <span className="text-sm font-medium">
            {pendingCount > 0
              ? `Нет сети · ${pendingCount} ${pluralizeRecords(pendingCount)} ${pendingCount === 1 ? 'ждёт' : 'ждут'} отправки`
              : 'Нет сети · данные сохраняются на телефоне'}
          </span>
        </div>
      </div>
    )
  }

  if (!syncFailed) return null

  return (
    <div className="fixed bottom-20 left-4 right-4 z-[55] pointer-events-none">
      <div className="max-w-md mx-auto bg-error-container text-on-error-container rounded-xl px-4 py-3 shadow-lg flex items-center justify-between gap-3 pointer-events-auto">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="material-symbols-outlined text-base shrink-0">sync_problem</span>
          <span className="text-sm font-medium truncate">Не удалось синхронизировать с сервером</span>
        </div>
        <button
          type="button"
          disabled={retrying}
          onClick={async () => {
            setRetrying(true)
            try {
              await retrySync()
            } finally {
              setRetrying(false)
            }
          }}
          className="shrink-0 px-3 py-1.5 rounded-lg bg-on-error-container/10 text-on-error-container text-xs font-semibold active:scale-95 transition-transform disabled:opacity-50"
        >
          {retrying ? '…' : 'Повторить'}
        </button>
      </div>
    </div>
  )
}
