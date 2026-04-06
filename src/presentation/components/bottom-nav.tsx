import { Link, useLocation, useNavigate } from 'react-router-dom'

export function BottomNav() {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const items = [
    { path: '/', label: 'Главная', icon: 'home' },
    { path: '/stats', label: 'Статистика', icon: 'analytics' },
    { path: '/profile', label: 'Профиль', icon: 'person' },
  ]

  return (
    <nav className="fixed bottom-0 left-0 w-full z-50 flex justify-around items-center px-4 pb-safe h-16 bg-surface/80 backdrop-blur-md shadow-[0_-4px_24px_rgba(50,51,49,0.04)] rounded-t-xl">
      {items.map((item) => {
        const active = pathname === item.path || (item.path === '/stats' && pathname.startsWith('/stats'))
        return (
          <Link
            key={item.path}
            to={item.path}
            onClick={(e) => {
              if (item.path === '/' && pathname === '/') {
                e.preventDefault()
                navigate('/', { state: { resetToHome: Date.now() } })
              }
            }}
            className={active
              ? 'flex flex-col items-center justify-center bg-primary-container/20 text-primary rounded-xl px-3 py-1 active:scale-90 transition-all duration-300'
              : 'flex flex-col items-center justify-center text-on-surface/50 px-3 py-1 active:scale-90 transition-all duration-300 hover:bg-surface-container-low'
            }
          >
            <span
              className="material-symbols-outlined"
              style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
            >{item.icon}</span>
            <span className="text-[10px] uppercase tracking-wider mt-0.5">{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
