import { describe, it, expect } from 'vitest'
import { createReadingDetails } from '@/domain/entities/reading-details'

describe('ReadingDetails', () => {
  it('creates reading details with valid pages', () => {
    const details = createReadingDetails({
      sessionId: 'session-1',
      bookId: 'book-1',
      startPage: 50,
      endPage: 80,
      comment: 'Интересная глава',
    })

    expect(details.startPage).toBe(50)
    expect(details.endPage).toBe(80)
    expect(details.comment).toBe('Интересная глава')
  })

  it('allows null endPage (session in progress)', () => {
    const details = createReadingDetails({
      sessionId: 'session-1',
      bookId: 'book-1',
      startPage: 50,
      endPage: null,
      comment: null,
    })

    expect(details.endPage).toBeNull()
  })

  it('rejects endPage less than startPage', () => {
    expect(() =>
      createReadingDetails({
        sessionId: 'session-1',
        bookId: 'book-1',
        startPage: 80,
        endPage: 50,
        comment: null,
      })
    ).toThrow('Конечная страница не может быть меньше начальной')
  })

  it('rejects negative startPage', () => {
    expect(() =>
      createReadingDetails({
        sessionId: 'session-1',
        bookId: 'book-1',
        startPage: -1,
        endPage: null,
        comment: null,
      })
    ).toThrow('Номер страницы не может быть отрицательным')
  })
})
