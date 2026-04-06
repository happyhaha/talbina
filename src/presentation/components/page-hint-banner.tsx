import { useUserSettings } from '@/presentation/hooks/use-user-settings'

interface PageHintBannerProps {
  hintId: string
  icon: string
  title: string
  text: string
}

export function PageHintBanner({ hintId, icon, title, text }: PageHintBannerProps) {
  const { isHintDismissed, dismissHint } = useUserSettings()

  if (isHintDismissed(hintId)) return null

  return (
    <div className="mb-5 p-4 rounded-2xl bg-gradient-to-br from-primary-container/20 to-tertiary-container/10 border border-primary/15 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="text-xl shrink-0 mt-0.5">{icon}</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-on-surface mb-1">{title}</p>
          <p className="text-[13px] text-on-surface-variant leading-relaxed">{text}</p>
        </div>
      </div>
      <div className="flex justify-end mt-3">
        <button
          onClick={() => dismissHint(hintId)}
          className="px-4 py-1.5 text-xs font-bold text-primary bg-primary/10 rounded-lg active:scale-95 transition-all"
        >
          Понятно
        </button>
      </div>
    </div>
  )
}
