import { Link } from 'react-router-dom'
import { Icon } from '@/presentation/components/icon'

export function TopAppBar() {
  return (
    <header className="fixed top-0 w-full z-50 flex items-center justify-between px-4 h-14 bg-surface/80 backdrop-blur-md shadow-[0_8px_24px_rgba(50,51,49,0.04)]">
      <Link to="/" className="flex items-center gap-2">
        <Icon name="spa" className="text-primary text-2xl" />
        <h1 className="font-headline text-xl font-bold text-primary lowercase tracking-tight">talbina</h1>
      </Link>
    </header>
  )
}
