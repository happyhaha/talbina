import { describe, it, expect, beforeEach, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, waitFor } from '@testing-library/react'
import { ActivityData } from '@/domain/types'

let mockBootstrapDone = false
let mockActivities: ActivityData[] = []
const listeners = new Set<(store: string) => void>()

const mockActivityRepo = {
  getAll: vi.fn(async () => mockActivities),
  getById: vi.fn(),
  save: vi.fn(async (a: ActivityData) => {
    mockActivities = [...mockActivities, a]
    listeners.forEach((l) => l('activities'))
  }),
  delete: vi.fn(),
  archive: vi.fn(),
  unarchive: vi.fn(),
}

const mockLocalStore = {
  subscribe: (fn: (store: string) => void) => {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
}

const mockUser = { id: 'u1' }

vi.mock('@/presentation/hooks/use-auth', () => ({
  useAuth: () => ({ user: mockUser }),
}))

vi.mock('@/presentation/providers/app-provider', () => ({
  useRepositories: () => ({
    activityRepo: mockActivityRepo,
    localStore: mockLocalStore,
    bootstrapDone: mockBootstrapDone,
  }),
}))

import { useActivities } from './use-activities'

function Probe() {
  const { activities } = useActivities()
  return <div data-testid="count">{activities.length}</div>
}

describe('useActivities (duplicate reading prevention)', () => {
  beforeEach(() => {
    mockBootstrapDone = false
    mockActivities = []
    listeners.clear()
    vi.clearAllMocks()
  })

  it('does not auto-create Чтение before bootstrapDone is true or when bootstrapPull delivers it', async () => {
    const { rerender, getByTestId } = render(<Probe />)

    await waitFor(() => {
      expect(mockActivityRepo.getAll).toHaveBeenCalledTimes(1)
    })
    expect(mockActivityRepo.save).not.toHaveBeenCalled()

    // Simulate bootstrapPull delivering existing 'Чтение' activity
    mockActivities = [
      {
        id: 'existing-reading',
        userId: 'u1',
        name: 'Чтение',
        icon: '📖',
        color: null,
        type: 'reading',
        isSystem: true,
        createdAt: new Date(),
        archivedAt: null,
        updatedAt: new Date(),
      },
    ]
    listeners.forEach((l) => l('activities'))
    mockBootstrapDone = true
    rerender(<Probe />)

    await waitFor(() => {
      expect(getByTestId('count')).toHaveTextContent('1')
    })
    expect(mockActivityRepo.save).not.toHaveBeenCalled()
  })

  it('creates Чтение exactly once after bootstrapDone when none exists', async () => {
    mockBootstrapDone = true
    render(<Probe />)

    await waitFor(() => {
      expect(mockActivityRepo.save).toHaveBeenCalledTimes(1)
    })
  })
})
