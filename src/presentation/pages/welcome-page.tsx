import { useNavigate } from 'react-router-dom'
import { useUserSettings } from '@/presentation/hooks/use-user-settings'

export function WelcomePage() {
  const navigate = useNavigate()
  const { markWelcomeSeen } = useUserSettings()

  async function handleDone() {
    await markWelcomeSeen()
    navigate('/onboarding', { replace: true })
  }

  return (
    <div className="bg-surface text-on-surface h-screen flex flex-col overflow-hidden">
      <main className="flex-1 flex flex-col items-center justify-center px-8 max-w-md mx-auto text-center">
        <span className="material-symbols-outlined text-primary text-5xl mb-6">auto_stories</span>
        <h1 className="font-headline text-3xl font-bold text-on-surface tracking-tight mb-6">Ваш читательский дневник</h1>
        <div className="space-y-3 text-sm text-on-surface-variant leading-relaxed">
          <p>Ведите полку прочитанных книг, записывайте сессии чтения и наблюдайте за своим прогрессом.</p>
        </div>
      </main>

      <footer className="px-8 pb-10 max-w-md mx-auto w-full">
        <button
          onClick={handleDone}
          className="w-full py-4 bg-gradient-to-r from-primary to-primary-container text-on-primary font-semibold rounded-xl shadow-lg active:scale-[0.98] transition-all"
        >
          Начать
        </button>
      </footer>
    </div>
  )
}
