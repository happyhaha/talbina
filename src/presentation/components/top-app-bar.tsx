import { useAuth } from '@/presentation/hooks/use-auth'
import { Link } from 'react-router-dom'

export function TopAppBar() {
  const { signOut } = useAuth()

  return (
    <header className="fixed top-0 w-full z-50 flex items-center justify-between px-4 h-14 bg-surface/80 backdrop-blur-md shadow-[0_8px_24px_rgba(50,51,49,0.04)]">
      <Link to="/" className="flex items-center gap-2">
        <span className="material-symbols-outlined text-primary">spa</span>
        <h1 className="font-headline text-xl font-bold text-primary lowercase tracking-tight">talbina</h1>
      </Link>
      <button onClick={() => signOut().catch(() => {})} className="w-8 h-8 flex items-center justify-center text-on-surface/60 hover:opacity-80 transition-opacity">
        <span className="material-symbols-outlined">logout</span>
      </button>
    </header>
  )
}
