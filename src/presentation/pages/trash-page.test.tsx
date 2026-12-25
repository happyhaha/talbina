import '@testing-library/jest-dom/vitest'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { TrashPage } from './trash-page'
import { BookData } from '@/domain/types'

const restoreBook = vi.fn().mockResolvedValue(undefined)
const permanentlyDeleteBook = vi.fn().mockResolvedValue(undefined)
const emptyTrash = vi.fn().mockResolvedValue(undefined)

let mockTrashedBooks: BookData[] = []

vi.mock('@/presentation/hooks/use-books', () => ({
  useBooks: () => ({
    trashedBooks: mockTrashedBooks,
    restoreBook,
    permanentlyDeleteBook,
    emptyTrash,
  }),
}))

function makeBook(overrides: Partial<BookData> = {}): BookData {
  return {
    id: 'b1',
    userId: 'u1',
    title: 'Дюна',
    author: 'Фрэнк Герберт',
    totalPages: 600,
    initialPage: 0,
    currentPage: 120,
    coverUrl: null,
    status: 'reading',
    createdAt: new Date('2026-10-01T10:00:00Z'),
    finishedAt: null,
    rating: null,
    readMonth: null,
    readYear: null,
    note: null,
    deletedAt: new Date('2026-12-20T10:00:00Z'),
    updatedAt: new Date('2026-12-20T10:00:00Z'),
    ...overrides,
  }
}

describe('TrashPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockTrashedBooks = []
  })

  it('показывает пустое состояние когда корзина пуста', () => {
    render(
      <MemoryRouter>
        <TrashPage />
      </MemoryRouter>,
    )

    expect(screen.getByText('Корзина')).toBeInTheDocument()
    expect(screen.getByText('Корзина пуста')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Очистить' })).not.toBeInTheDocument()
  })

  it('отображает удалённые книги и восстанавливает по нажатию', async () => {
    mockTrashedBooks = [makeBook()]

    render(
      <MemoryRouter>
        <TrashPage />
      </MemoryRouter>,
    )

    expect(screen.getByText('Дюна')).toBeInTheDocument()
    expect(screen.getByText('Фрэнк Герберт')).toBeInTheDocument()
    expect(screen.getByText(/Удалена 20 дек 2026/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Восстановить' }))

    await waitFor(() => {
      expect(restoreBook).toHaveBeenCalledWith('b1')
    })
  })

  it('спрашивает подтверждение перед удалением навсегда', async () => {
    mockTrashedBooks = [makeBook()]
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)

    render(
      <MemoryRouter>
        <TrashPage />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Удалить навсегда' }))
    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(permanentlyDeleteBook).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Удалить навсегда' }))
    await waitFor(() => {
      expect(permanentlyDeleteBook).toHaveBeenCalledWith('b1')
    })

    confirmSpy.mockRestore()
  })
})
