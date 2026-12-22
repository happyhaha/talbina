import { describe, it, expect, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { BookCompletionFlow } from './book-completion-flow'

describe('BookCompletionFlow', () => {
  it('confirms completion, shows confetti celebration, saves rating with initial month/year, and dismisses', async () => {
    const onFinishBook = vi.fn().mockResolvedValue(undefined)
    const onRateBook = vi.fn().mockResolvedValue(undefined)
    const onDismiss = vi.fn().mockResolvedValue(undefined)

    render(
      <BookCompletionFlow
        bookTitle="Дюна"
        totalPages={600}
        finalPage={600}
        initialMonth={2}
        initialYear={2026}
        onFinishBook={onFinishBook}
        onRateBook={onRateBook}
        onDismiss={onDismiss}
      />,
    )

    expect(screen.getByText('Дочитала «Дюна»?')).toBeInTheDocument()
    expect(screen.getByText('Страница 600 — это конец книги')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Да, в прочитанные' }))

    await waitFor(() => {
      expect(onFinishBook).toHaveBeenCalledOnce()
      expect(screen.getByText('Книга прочитана!')).toBeInTheDocument()
    })
    expect(screen.getByText('600 стр.')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('—'), { target: { value: '9' } })
    fireEvent.click(screen.getByRole('button', { name: 'Готово' }))

    await waitFor(() => {
      expect(onRateBook).toHaveBeenCalledWith(9, 2, 2026)
      expect(onDismiss).toHaveBeenCalledOnce()
    })
  })

  it('dismisses without finishing when clicking Пока нет', async () => {
    const onFinishBook = vi.fn().mockResolvedValue(undefined)
    const onDismiss = vi.fn().mockResolvedValue(undefined)

    render(
      <BookCompletionFlow
        bookTitle="Дюна"
        totalPages={600}
        finalPage={600}
        onFinishBook={onFinishBook}
        onDismiss={onDismiss}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Пока нет' }))

    await waitFor(() => {
      expect(onDismiss).toHaveBeenCalledOnce()
    })
    expect(onFinishBook).not.toHaveBeenCalled()
  })

  it('supports manual finish without finalPage or totalPages', async () => {
    const onFinishBook = vi.fn().mockResolvedValue(undefined)
    const onDismiss = vi.fn().mockResolvedValue(undefined)

    render(
      <BookCompletionFlow
        bookTitle="Без страниц"
        totalPages={null}
        onFinishBook={onFinishBook}
        onDismiss={onDismiss}
      />,
    )

    expect(screen.getByText('Перенести книгу в «Прочитанные»?')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Да, в прочитанные' }))

    await waitFor(() => {
      expect(screen.getByText('Книга прочитана!')).toBeInTheDocument()
    })
    expect(screen.queryByText(/стр\./)).not.toBeInTheDocument()
  })
})
