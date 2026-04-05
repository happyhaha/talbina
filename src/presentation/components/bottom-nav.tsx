import { Link, useLocation } from 'react-router-dom'

export function BottomNav() {
  const { pathname } = useLocation()

  const items = [
    { path: '/', label: 'Главная', icon: 'home' },
    { path: '/stats', label: 'Статистика', icon: 'analytics' },
    { path: '/books', label: 'Книги', icon: 'menu_book' },
  ]

  return (
    <nav className="bottom-nav">
      {items.map((item) => (
        <Link
          key={item.path}
          to={item.path}
          className={`bottom-nav__item ${pathname === item.path ? 'bottom-nav__item--active' : ''}`}
        >
          <span className="material-symbols-outlined">{item.icon}</span>
          <span className="bottom-nav__label">{item.label}</span>
        </Link>
      ))}
    </nav>
  )
}
