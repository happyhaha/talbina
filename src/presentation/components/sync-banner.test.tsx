import { describe, it, expect, vi, beforeEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

const mockUseConnectionStatus = vi.fn()

vi.mock('@/presentation/hooks/use-connection-status', () => ({
  useConnectionStatus: () => mockUseConnectionStatus(),
}))

import { SyncBanner } from './sync-banner'

describe('SyncBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows calm offline message when offline with no pending writes', () => {
    mockUseConnectionStatus.mockReturnValue({
      online: false,
      syncFailed: false,
      pendingCount: 0,
      failedCount: 0,
      retrySync: vi.fn(),
    })

    render(<SyncBanner />)
    expect(screen.getByText('Нет сети · данные сохраняются на телефоне')).toBeInTheDocument()
  })

  it('shows pending count when offline with queued records', () => {
    mockUseConnectionStatus.mockReturnValue({
      online: false,
      syncFailed: false,
      pendingCount: 2,
      failedCount: 0,
      retrySync: vi.fn(),
    })

    render(<SyncBanner />)
    expect(screen.getByText('Нет сети · 2 записи ждут отправки')).toBeInTheDocument()
  })

  it('shows retry button when online with syncFailed and invokes retrySync', async () => {
    const retrySync = vi.fn().mockResolvedValue(undefined)
    mockUseConnectionStatus.mockReturnValue({
      online: true,
      syncFailed: true,
      pendingCount: 1,
      failedCount: 1,
      retrySync,
    })

    render(<SyncBanner />)
    expect(screen.getByText('Не удалось синхронизировать с сервером')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    await waitFor(() => {
      expect(retrySync).toHaveBeenCalledOnce()
    })
  })

  it('renders nothing when online and no sync error', () => {
    mockUseConnectionStatus.mockReturnValue({
      online: true,
      syncFailed: false,
      pendingCount: 0,
      failedCount: 0,
      retrySync: vi.fn(),
    })

    const { container } = render(<SyncBanner />)
    expect(container).toBeEmptyDOMElement()
  })
})
