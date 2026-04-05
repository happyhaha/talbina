export const AUTO_LIMIT_MS = 3 * 60 * 60 * 1000 // 3 hours

export const ACTIVITY_COLORS = [
  '#894e58', // rose (primary)
  '#5b7a6e', // sage
  '#6b5b8a', // lavender
  '#8a6b5b', // clay
  '#5b6b8a', // steel blue
  '#7a5b5b', // dusty red
  '#5b8a7a', // teal
  '#8a7a5b', // olive
  '#6b5b6b', // plum
  '#5b7a7a', // ocean
]

export const SYSTEM_ACTIVITIES = [
  {
    name: 'Чтение',
    icon: '📖',
    type: 'reading' as const,
  },
] as const

export const SYSTEM_ACTIVITY_NAMES = SYSTEM_ACTIVITIES.map((a) => a.name)
