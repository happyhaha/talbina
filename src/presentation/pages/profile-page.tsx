import { useAuth } from '@/presentation/hooks/use-auth'
import { useTheme } from '@/presentation/hooks/use-theme'
import { PageHintBanner } from '@/presentation/components/page-hint-banner'

export function ProfilePage() {
  const { user, signOut } = useAuth()
  const { theme, toggle } = useTheme()

  return (
    <main className="pt-20 px-4 max-w-md mx-auto pb-24 space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold font-headline text-on-surface">Настройки</h2>
      </div>

      <PageHintBanner
        hintId="profile"
        icon="⚙️"
        title="Настройки"
        text="Переключите тему оформления или выйдите из аккаунта."
      />

      {/* User info */}
      <section className="bg-surface-container-lowest rounded-xl p-5 border border-outline-variant/15">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <span className="material-symbols-outlined text-primary">person</span>
          </div>
          <div>
            <p className="font-semibold text-on-surface">{user?.email}</p>
          </div>
        </div>
      </section>

      {/* Theme */}
      <section className="bg-surface-container-lowest rounded-xl p-5 border border-outline-variant/15">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center">
              <span className="material-symbols-outlined text-on-surface-variant">{theme === 'dark' ? 'dark_mode' : 'light_mode'}</span>
            </div>
            <div>
              <p className="font-semibold text-on-surface">Тема</p>
              <p className="text-xs text-on-surface-variant">{theme === 'dark' ? 'Тёмная' : 'Светлая'}</p>
            </div>
          </div>
          <button
            onClick={toggle}
            className={`w-12 h-7 rounded-full transition-colors duration-300 relative ${theme === 'dark' ? 'bg-primary' : 'bg-surface-container-high'}`}
          >
            <div className={`w-5 h-5 bg-surface-container-lowest rounded-full absolute top-1 transition-transform duration-300 ${theme === 'dark' ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>
      </section>

      {/* Sign out */}
      <section>
        <button
          onClick={() => signOut().catch(() => {})}
          className="w-full py-4 bg-surface-container-high text-on-surface-variant font-semibold rounded-xl active:scale-[0.98] transition-all"
        >
          Выйти из аккаунта
        </button>
      </section>
    </main>
  )
}
