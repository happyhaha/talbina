import { useState, FormEvent } from 'react'
import { useAuth } from '@/presentation/hooks/use-auth'
import { Link, useNavigate } from 'react-router-dom'

export function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await signIn(email, password)
      navigate('/', { replace: true })
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-surface font-body text-on-surface min-h-screen flex items-center justify-center p-6">
      {/* Auth Container */}
      <main className="w-full max-w-[400px] flex flex-col gap-8">
        {/* Brand Header */}
        <header className="text-center space-y-2">
          <h1 className="font-headline font-extrabold text-4xl tracking-tight text-primary">Talbina</h1>
          <p className="text-on-surface-variant text-sm font-medium tracking-wide">Ваш путь к осознанной продуктивности</p>
        </header>

        {/* Form Section */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            {/* Email Field */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-widest px-1" htmlFor="email">Email</label>
              <div className="relative">
                <input className="w-full bg-surface-container-lowest border-none rounded-lg h-12 px-4 focus:ring-2 focus:ring-primary-container transition-all placeholder:text-outline/50 text-on-surface" id="email" placeholder="example@soul.com" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-on-surface-variant uppercase tracking-widest px-1" htmlFor="password">Пароль</label>
              <div className="relative">
                <input className="w-full bg-surface-container-lowest border-none rounded-lg h-12 px-4 focus:ring-2 focus:ring-primary-container transition-all placeholder:text-outline/50 text-on-surface" id="password" placeholder="••••••••" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
            </div>
          </div>

          {error && <p className="text-error text-sm font-medium text-center">{error}</p>}

          {/* Action Buttons */}
          <div className="flex flex-col gap-4">
            <button type="submit" disabled={loading} className="bg-gradient-to-br from-primary to-primary-container text-on-primary font-semibold h-12 rounded-lg shadow-md active:scale-[0.98] transition-transform duration-200 disabled:opacity-50">
              {loading ? 'Входим...' : 'Войти в аккаунт'}
            </button>
            <div className="flex items-center gap-4 py-2">
              <div className="h-[1px] flex-grow bg-surface-container-high"></div>
              <span className="text-outline-variant text-xs font-medium">или</span>
              <div className="h-[1px] flex-grow bg-surface-container-high"></div>
            </div>
            <Link to="/register" className="bg-surface-container-high text-primary font-semibold h-12 rounded-lg hover:bg-surface-container-highest transition-colors active:scale-[0.98] flex items-center justify-center">
              Регистрация
            </Link>
          </div>
        </form>

        {/* Footer Links */}
        <footer className="flex justify-center gap-6">
          <span className="text-xs text-on-surface-variant">Забыли пароль?</span>
        </footer>
      </main>

      {/* Visual Embellishment: Soft Ambient Glow */}
      <div className="fixed -top-24 -left-24 w-96 h-96 bg-primary-container/10 blur-[100px] rounded-full -z-10"></div>
      <div className="fixed -bottom-24 -right-24 w-96 h-96 bg-tertiary-container/20 blur-[100px] rounded-full -z-10"></div>
    </div>
  )
}
