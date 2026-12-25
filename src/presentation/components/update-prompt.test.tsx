import '@testing-library/jest-dom/vitest'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { UpdatePrompt } from './update-prompt'

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [true, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}))

describe('UpdatePrompt', () => {
  it('renders at the top below the app header and above floating bars', () => {
    render(<UpdatePrompt />)

    const banner = screen.getByText('Доступно обновление').closest('div')
    expect(banner).toHaveClass('fixed', 'z-[70]')
    expect(banner).toHaveStyle({ top: 'calc(env(safe-area-inset-top, 0px) + 4rem)' })
    expect(banner?.style.bottom).toBe('')
  })
})
