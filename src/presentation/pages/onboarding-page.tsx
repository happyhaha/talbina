import { useState } from 'react'
import { useActivities } from '@/presentation/hooks/use-activities'
import { useNavigate } from 'react-router-dom'

import { SYSTEM_ACTIVITIES } from '@/domain/constants'

export function OnboardingPage() {
  const { activities, createActivity, addSystemActivity } = useActivities()
  const navigate = useNavigate()
  const [customName, setCustomName] = useState('')

  async function handleAddSystem(name: string) {
    await addSystemActivity(name)
  }

  async function handleAddCustom() {
    if (!customName) return
    await createActivity(customName, '✨')
    setCustomName('')
  }

  function handleDone() {
    navigate('/', { replace: true })
  }

  const isSelected = (name: string) => activities.some((a) => a.name === name)

  return (
    <div className="bg-surface font-body text-on-surface min-h-screen">
      <main className="max-w-md mx-auto px-6 pt-20 pb-32">
        {/* Header Section */}
        <header className="mb-10">
          <h1 className="text-3xl font-headline font-bold tracking-tight text-on-surface leading-tight">Чем вы занимаетесь?</h1>
          <p className="text-on-surface-variant mt-2 text-sm">Выберите из готовых или создайте своё</p>
        </header>

        {/* System activities */}
        {SYSTEM_ACTIVITIES.filter((sa) => !isSelected(sa.name)).length > 0 && (
          <div className="space-y-2">
            {SYSTEM_ACTIVITIES.filter((sa) => !isSelected(sa.name)).map((sa) => (
              <button
                key={sa.name}
                onClick={() => handleAddSystem(sa.name)}
                className="w-full flex items-center justify-between p-3 rounded-xl transition-all active:scale-[0.98] bg-surface-container-lowest border border-outline-variant/15 hover:bg-surface-container-low"
              >
                <span className="font-semibold text-sm text-on-surface">{sa.name}</span>
                <span className="material-symbols-outlined text-on-surface-variant/30 text-lg">add</span>
              </button>
            ))}
          </div>
        )}

        {/* Custom activity */}
        <section className="mt-8">
          <h3 className="font-semibold text-on-surface mb-4">Создать своё</h3>
          <div className="flex gap-3">
            <input className="flex-1 bg-surface-container-lowest border-none rounded-lg h-12 px-4 focus:ring-2 focus:ring-primary-container transition-all placeholder:text-outline/50 text-on-surface" placeholder="Название занятия" value={customName} onChange={(e) => setCustomName(e.target.value)} />
            <button onClick={handleAddCustom} disabled={!customName} className="bg-surface-container-high text-primary font-semibold px-5 rounded-lg active:scale-95 transition-all disabled:opacity-40">
              <span className="material-symbols-outlined">add</span>
            </button>
          </div>
        </section>

        {/* CTA Section */}
        {activities.length > 0 && (
          <section className="mt-8">
            <button onClick={handleDone} className="w-full bg-gradient-to-br from-primary to-primary-container text-on-primary font-semibold py-4 rounded-lg shadow-lg shadow-primary/20 active:scale-95 transition-all">
              Продолжить
            </button>
          </section>
        )}
      </main>
    </div>
  )
}
