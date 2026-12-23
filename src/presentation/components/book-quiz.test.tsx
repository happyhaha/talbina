import { describe, it, expect, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BookQuiz } from './book-quiz'

describe('BookQuiz', () => {
  it('allows completing the quiz with an empty author', () => {
    const onComplete = vi.fn()
    render(<BookQuiz onComplete={onComplete} onCancel={vi.fn()} />)

    fireEvent.change(screen.getByPlaceholderText('Название книги'), { target: { value: '  Дюна  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Далее' }))

    // Leave author empty and proceed
    const nextBtn = screen.getByRole('button', { name: 'Далее' })
    expect(nextBtn).not.toBeDisabled()
    fireEvent.click(nextBtn)

    fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '500' } })
    fireEvent.click(screen.getByRole('button', { name: 'Далее' }))

    fireEvent.click(screen.getByRole('button', { name: 'Только начинаю' }))

    expect(onComplete).toHaveBeenCalledWith('Дюна', '', 500, 0)
  })

  it('disables submit when current page is negative', () => {
    const onComplete = vi.fn()
    render(<BookQuiz onComplete={onComplete} onCancel={vi.fn()} />)

    fireEvent.change(screen.getByPlaceholderText('Название книги'), { target: { value: 'Дюна' } })
    fireEvent.click(screen.getByRole('button', { name: 'Далее' }))
    fireEvent.click(screen.getByRole('button', { name: 'Далее' }))

    fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '500' } })
    fireEvent.click(screen.getByRole('button', { name: 'Далее' }))
    fireEvent.click(screen.getByRole('button', { name: 'Уже читаю' }))

    const doneBtn = screen.getByRole('button', { name: 'Готово' })
    expect(doneBtn).toBeDisabled()

    fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '-5' } })
    expect(doneBtn).toBeDisabled()

    fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '120' } })
    expect(doneBtn).not.toBeDisabled()
    fireEvent.click(doneBtn)

    expect(onComplete).toHaveBeenCalledWith('Дюна', '', 500, 120)
  })
})
