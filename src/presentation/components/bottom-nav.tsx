import { Link, useLocation } from 'react-router-dom'
import { Icon, IconName } from '@/presentation/components/icon'

export function BottomNav() {
  const { pathname } = useLocation()

  const items: { path: string; label: string; icon: IconName }[] = [
    { path: '/', label: 'Читаю', icon: 'auto_stories' },
    { path: '/library', label: 'Прочитано', icon: 'library_books' },
    { path: '/progress', label: 'Прогресс', icon: 'trending_up' },
    { path: '/profile', label: 'Профиль', icon: 'person' },
  ]

  return (
    <nav className="fixed bottom-0 left-0 w-full z-50 flex justify-around items-center px-4 pb-safe h-16 bg-surface/80 backdrop-blur-md shadow-[0_-4px_24px_rgba(50,51,49,0.04)] rounded-t-xl">
      {items.map((item) => {
        const active = pathname === item.path
          || (item.path === '/library' && pathname.startsWith('/library'))
          || (item.path === '/progress' && pathname.startsWith('/progress'))
        return (
          <Link
            key={item.path}
            to={item.path}
            replace
            className={active
              ? 'flex flex-col items-center justify-center bg-primary-container/20 text-primary rounded-xl px-3 py-1 active:scale-90 transition-all duration-300'
              : 'flex flex-col items-center justify-center text-on-surface/50 px-3 py-1 active:scale-90 transition-all duration-300 hover:bg-surface-container-low'
            }
          >
            <Icon name={item.icon} className="text-2xl" filled={active} />
            <span className="text-[10px] uppercase tracking-wider mt-0.5">{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
