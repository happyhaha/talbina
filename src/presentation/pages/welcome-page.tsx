import { useNavigate } from 'react-router-dom'
import { useUserSettings } from '@/presentation/hooks/use-user-settings'

export function WelcomePage() {
  const navigate = useNavigate()
  const { markWelcomeSeen } = useUserSettings()

  async function handleDone() {
    await markWelcomeSeen()
    navigate('/onboarding')
  }

  return (
    <div className="bg-surface text-on-surface min-h-screen flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-center px-8 max-w-md mx-auto text-center">
        <span className="material-symbols-outlined text-primary text-5xl mb-8">spa</span>
        <h1 className="font-headline text-3xl font-bold text-on-surface tracking-tight mb-3">Добро пожаловать</h1>
        <p className="text-on-surface-variant text-sm">в Talbina</p>
      </main>

      <footer className="px-8 pb-12 max-w-md mx-auto w-full">
        <button
          onClick={handleDone}
          className="w-full py-4 bg-gradient-to-r from-primary to-primary-container text-on-primary font-semibold rounded-xl shadow-lg active:scale-[0.98] transition-all"
        >
          Начать 🤍
        </button>
      </footer>
    </div>
  )
}
