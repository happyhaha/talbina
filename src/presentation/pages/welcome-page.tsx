import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUserSettings } from '@/presentation/hooks/use-user-settings'

export function WelcomePage() {
  const navigate = useNavigate()
  const { markWelcomeSeen } = useUserSettings()
  const [loading, setLoading] = useState(false)

  async function handleDone() {
    if (loading) return
    setLoading(true)
    await markWelcomeSeen()
    navigate('/onboarding', { replace: true })
  }

  return (
    <div className="bg-surface text-on-surface h-screen flex flex-col overflow-hidden">
      <main className="flex-1 flex flex-col items-center justify-center px-8 max-w-md mx-auto text-center">
        <span className="material-symbols-outlined text-primary text-6xl mb-8" style={{ fontVariationSettings: "'FILL' 1" }}>spa</span>
        <h1 className="font-headline text-3xl font-bold text-on-surface tracking-tight mb-4">Talbina</h1>
        <p className="text-lg text-on-surface-variant mb-8">Ваш читательский дневник</p>

        <div className="space-y-4 text-sm text-on-surface-variant leading-relaxed">
          <div className="flex items-start gap-3 text-left">
            <span className="text-lg shrink-0 mt-0.5">📚</span>
            <p>Сохраняйте прочитанные книги с оценкой и впечатлениями — ваша личная полка</p>
          </div>
          <div className="flex items-start gap-3 text-left">
            <span className="text-lg shrink-0 mt-0.5">⏱</span>
            <p>Записывайте сессии чтения — страницы, время, мысли после каждой главы</p>
          </div>
          <div className="flex items-start gap-3 text-left">
            <span className="text-lg shrink-0 mt-0.5">📈</span>
            <p>Наблюдайте за прогрессом — сколько читаете, как двигаетесь, что впереди</p>
          </div>
        </div>
      </main>

      <footer className="px-8 pb-10 max-w-md mx-auto w-full">
        <button
          onClick={handleDone}
          disabled={loading}
          className="w-full py-4 bg-gradient-to-r from-primary to-primary-container text-on-primary font-semibold rounded-xl shadow-lg active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {loading ? 'Загрузка...' : 'Начать'}
        </button>
      </footer>
    </div>
  )
}
