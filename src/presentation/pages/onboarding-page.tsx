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
    navigate('/')
  }

  const isSelected = (name: string) => activities.some((a) => a.name === name)

  return (
    <div className="bg-surface font-body text-on-surface min-h-screen">
      <main className="max-w-md mx-auto px-6 pt-20 pb-32">
        {/* Header Section */}
        <header className="mb-10">
          <h1 className="text-3xl font-headline font-bold tracking-tight text-on-surface leading-tight">Выберите ваши занятия</h1>
          <p className="text-on-surface-variant mt-2 text-sm">Выберите основные активности, которые вы хотите отслеживать ежедневно.</p>
        </header>

        {/* System activities */}
        <div className="space-y-2">
          {SYSTEM_ACTIVITIES.map((sa) => {
            const selected = isSelected(sa.name)
            return (
              <button
                key={sa.name}
                onClick={() => handleAddSystem(sa.name)}
                disabled={selected}
                className={`w-full flex items-center justify-between p-3 rounded-xl transition-all active:scale-[0.98] ${selected ? 'bg-primary-container/10 border-2 border-primary/20' : 'bg-surface-container-lowest border border-outline-variant/15 hover:bg-surface-container-low'}`}
              >
                <span className={`font-semibold text-sm ${selected ? 'text-primary' : 'text-on-surface'}`}>{sa.name}</span>
                {selected && (
                  <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                )}
              </button>
            )
          })}
        </div>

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

        {/* Selected activities */}
        {activities.length > 0 && (
          <section className="mt-8">
            <h3 className="font-semibold text-on-surface mb-4">Твои занятия</h3>
            <div className="space-y-2">
              {activities.map((a) => (
                <div key={a.id} className="flex items-center p-3 bg-surface-container-low rounded-xl">
                  <span className="font-medium text-on-surface">{a.name}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Curated Tile */}
        <section className="mt-8">
          <div className="relative w-full h-32 rounded-xl overflow-hidden shadow-sm">
            <img className="w-full h-full object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuBQvwLphlryZIfSBOHGhfVQzjiptGugDwNCI6s1xs2V-5zS08NtmX84O8EJ67poWcaI9DUwhHurpm4-Nalbnr-6AwbrViDeF5K-iD2MCD4f5teQPNHuQJbJ77BFWlMc75fNEmqA7OIGv-oUn_PE-bghHzXK9pG46H-iU_FCSntAJFcYBrpLGDy-A1SzEFSSHmqDs0fsp4zvNchhsZAaPwXnt-Nq5IYjj3REW2Z1ZMAfMxbGPeiQHJ4Sy1hHHz1tZdBwxSj_GBDCaN8" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent"></div>
            <div className="absolute bottom-3 left-3 bg-surface/80 backdrop-blur-md px-3 py-1.5 rounded-lg">
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Ваша личная гармония</p>
            </div>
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
