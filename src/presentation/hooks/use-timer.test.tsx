import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, act } from '@testing-library/react'
import { SessionData } from '@/domain/types'
import { AUTO_LIMIT_MS } from '@/domain/constants'

const mockUser = { id: 'u1' }
let mockActiveSession: SessionData | null = null

const mockSessionRepo = {
  getActive: vi.fn(async () => mockActiveSession),
  save: vi.fn(async () => {}),
  saveReadingDetails: vi.fn(async () => {}),
  getReadingDetails: vi.fn(async () => null),
  delete: vi.fn(async () => {}),
}

const mockLocalStore = {
  subscribe: () => () => {},
}

vi.mock('@/presentation/hooks/use-auth', () => ({
  useAuth: () => ({ user: mockUser }),
}))

vi.mock('@/presentation/providers/app-provider', () => ({
  useRepositories: () => ({
    sessionRepo: mockSessionRepo,
    localStore: mockLocalStore,
  }),
}))

import { useTimer } from './use-timer'

function TimerProbe({ onExpired }: { onExpired: () => void }) {
  useTimer({ onExpired })
  return null
}

describe('useTimer (3h auto-expiration)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-04-05T14:00:00Z'))
    mockActiveSession = {
      id: 's-expired',
      userId: 'u1',
      activityId: 'a1',
      startedAt: new Date(Date.now() - AUTO_LIMIT_MS - 60_000),
      stoppedAt: null,
      durationMs: null,
      pausedAt: null,
      totalPausedMs: 0,
      date: '2026-04-05',
      updatedAt: new Date(),
    }
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('calls onExpired exactly once and stops ticking immediately', async () => {
    const onExpired = vi.fn()
    render(<TimerProbe onExpired={onExpired} />)

    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(onExpired).toHaveBeenCalledTimes(1)

    await act(async () => {
      vi.advanceTimersByTime(10_000)
    })

    expect(onExpired).toHaveBeenCalledTimes(1)
  })
})
