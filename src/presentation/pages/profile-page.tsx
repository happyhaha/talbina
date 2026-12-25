import { Link } from 'react-router-dom'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useTheme } from '@/presentation/hooks/use-theme'
import { useBooks } from '@/presentation/hooks/use-books'
import { useRepositories } from '@/presentation/providers/app-provider'
import { PageHintBanner } from '@/presentation/components/page-hint-banner'
import { Icon } from '@/presentation/components/icon'

function pluralize(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 19) return many
  if (mod10 === 1) return one
  if (mod10 >= 2 && mod10 <= 4) return few
  return many
}

export function ProfilePage() {
  const { user, signOut } = useAuth()
  const { theme, toggle } = useTheme()
  const { trashedBooks } = useBooks()
  const { syncWorker, localStore } = useRepositories()

  async function handleSignOut() {
    const pendingCount = await syncWorker.getPendingCount()
    if (pendingCount > 0) {
      const confirmed = window.confirm(
        `У вас ${pendingCount} несохранённых ${pluralize(pendingCount, 'запись', 'записи', 'записей')}. Выйти всё равно?`
      )
      if (!confirmed) return
    }
    try {
      await localStore.clearAll()
      await signOut()
    } catch (err) {
      console.error('Sign out failed:', err)
    }
  }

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
        text="Переключите тему оформления, загляните в корзину или выйдите из аккаунта."
      />

      {/* User info */}
      <section className="bg-surface-container-lowest rounded-xl p-5 border border-outline-variant/15">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <Icon name="person" className="text-primary text-2xl" />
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
              <Icon name={theme === 'dark' ? 'dark_mode' : 'light_mode'} className="text-on-surface-variant text-xl" />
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

      {/* Trash */}
      <section>
        <Link
          to="/trash"
          className="bg-surface-container-lowest rounded-xl p-5 border border-outline-variant/15 flex items-center justify-between hover:bg-surface-container-low active:scale-[0.98] transition-all"
        >
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center">
              <Icon name="delete" className="text-on-surface-variant text-xl" />
            </div>
            <div>
              <p className="font-semibold text-on-surface">Корзина</p>
              <p className="text-xs text-on-surface-variant">
                {trashedBooks.length === 0
                  ? 'Пусто'
                  : `${trashedBooks.length} ${pluralize(trashedBooks.length, 'книга', 'книги', 'книг')}`}
              </p>
            </div>
          </div>
          <Icon name="chevron_right" className="text-on-surface-variant/40 text-xl" />
        </Link>
      </section>

      {/* Sign out */}
      <section>
        <button
          onClick={handleSignOut}
          className="w-full py-4 bg-surface-container-high text-on-surface-variant font-semibold rounded-xl active:scale-[0.98] transition-all"
        >
          Выйти из аккаунта
        </button>
      </section>
    </main>
  )
}
