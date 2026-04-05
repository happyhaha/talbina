export const AUTO_LIMIT_MS = 3 * 60 * 60 * 1000 // 3 hours

export const SYSTEM_ACTIVITIES = [
  {
    name: 'Чтение',
    icon: '📖',
    type: 'reading' as const,
  },
] as const

export const SYSTEM_ACTIVITY_NAMES = SYSTEM_ACTIVITIES.map((a) => a.name)
