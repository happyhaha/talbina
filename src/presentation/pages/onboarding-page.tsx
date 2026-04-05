import { useState } from 'react'
import { useActivities } from '@/presentation/hooks/use-activities'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/presentation/hooks/use-auth'
import { SYSTEM_ACTIVITIES } from '@/domain/constants'

export function OnboardingPage() {
  const { activities, createActivity, addSystemActivity } = useActivities()
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const [customName, setCustomName] = useState('')
  const [customIcon, setCustomIcon] = useState('')

  async function handleAddSystem(name: string) {
    await addSystemActivity(name)
  }

  async function handleAddCustom() {
    if (!customName || !customIcon) return
    await createActivity(customName, customIcon)
    setCustomName('')
    setCustomIcon('')
  }

  function handleDone() {
    navigate('/')
  }

  return (
    <div className="onboarding-page">
      <h1>Тальбина</h1>
      <button onClick={() => signOut().catch(() => {})} className="home-page__logout">Выйти</button>
      <h2>Добавь занятия</h2>
      <div className="onboarding-section">
        <h3>Готовые занятия</h3>
        {SYSTEM_ACTIVITIES.map((sa) => (
          <button key={sa.name} onClick={() => handleAddSystem(sa.name)} disabled={activities.some((a) => a.name === sa.name)}>
            {sa.icon} {sa.name}
          </button>
        ))}
      </div>
      <div className="onboarding-section">
        <h3>Создать своё</h3>
        <input placeholder="Название" value={customName} onChange={(e) => setCustomName(e.target.value)} />
        <input placeholder="Иконка (эмодзи)" value={customIcon} onChange={(e) => setCustomIcon(e.target.value)} />
        <button onClick={handleAddCustom} disabled={!customName || !customIcon}>Добавить</button>
      </div>
      {activities.length > 0 && (
        <div className="onboarding-section">
          <h3>Твои занятия:</h3>
          <ul>{activities.map((a) => <li key={a.id}>{a.icon} {a.name}</li>)}</ul>
          <button onClick={handleDone} className="onboarding-done">Готово</button>
        </div>
      )}
    </div>
  )
}
