import { describe, it, expect } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, fireEvent } from '@testing-library/react'
import { BookCover } from './book-cover'

describe('BookCover', () => {
  it('renders fallback SVG placeholder when src is null', () => {
    const { container } = render(<BookCover src={null} alt="Test book" />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('svg')).toBeInTheDocument()
  })

  it('falls back to placeholder on image load error and resets when src changes', () => {
    const { container, rerender } = render(
      <BookCover src="https://example.com/broken.jpg" alt="Test book" />,
    )
    const img = container.querySelector('img')
    expect(img).toBeInTheDocument()

    fireEvent.error(img!)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('svg')).toBeInTheDocument()

    rerender(<BookCover src="https://example.com/working.jpg" alt="Test book" />)
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://example.com/working.jpg')
  })
})
