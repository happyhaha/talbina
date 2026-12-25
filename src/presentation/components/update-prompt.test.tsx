import '@testing-library/jest-dom/vitest'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { UpdatePrompt } from './update-prompt'
import { MiniPlayer } from './mini-player'

let mockNeedRefresh = true
let mockIsRunning = false

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [mockNeedRefresh, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

vi.mock('@/presentation/providers/reading-timer-provider', () => ({
  useReadingTimer: () => ({
    isRunning: mockIsRunning,
    isPaused: false,
    elapsedMs: 12000,
    currentBookTitle: 'Дюна',
    stopReading: vi.fn(),
    pauseReading: vi.fn(),
    resumeReading: vi.fn(),
    showStopForm: false,
    stopFormData: null,
    handleStopFormSave: vi.fn(),
    handleStopFormFinishBook: vi.fn(),
    handleStopFormRate: vi.fn(),
    handleStopFormDismiss: vi.fn(),
  }),
}))

describe('UpdatePrompt & MiniPlayer stacking', () => {
  afterEach(() => {
    document.documentElement.style.removeProperty('--mini-player-offset')
    mockNeedRefresh = true
    mockIsRunning = false
  })

  it('positions UpdatePrompt above MiniPlayer z-index and lifts it when timer is running', () => {
    mockIsRunning = true
    const { unmount } = render(
      <>
        <UpdatePrompt />
        <MiniPlayer />
      </>,
    )

    const banner = screen.getByText('Доступно обновление').closest('div')
    expect(banner).toHaveClass('z-[70]')
    expect(banner).toHaveStyle({ bottom: 'calc(5rem + var(--mini-player-offset, 0px))' })
    expect(document.documentElement.style.getPropertyValue('--mini-player-offset')).toBe('4.25rem')

    unmount()
    expect(document.documentElement.style.getPropertyValue('--mini-player-offset')).toBe('')
  })

  it('keeps default offset when timer is not running', () => {
    mockIsRunning = false
    render(
      <>
        <UpdatePrompt />
        <MiniPlayer />
      </>,
    )

    expect(document.documentElement.style.getPropertyValue('--mini-player-offset')).toBe('')
  })
})
