import { useState, useEffect, FormEvent } from 'react'
import { BookData } from '@/domain/types'

interface ReadingStartFormProps {
  books: BookData[]
  onStart: (bookId: string, startPage: number) => void
  onCreateBook: (title: string, author?: string) => Promise<void>
  onCancel: () => void
}

export function ReadingStartForm({ books, onStart, onCreateBook, onCancel }: ReadingStartFormProps) {
  const [selectedBookId, setSelectedBookId] = useState(books[0]?.id ?? '')
  const [startPage, setStartPage] = useState('')
  useEffect(() => {
    if (books.length > 0 && !books.find(b => b.id === selectedBookId)) {
      setSelectedBookId(books[books.length - 1].id)
    }
  }, [books])

  const [showNewBook, setShowNewBook] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newAuthor, setNewAuthor] = useState('')

  async function handleNewBook(e: FormEvent) {
    e.preventDefault()
    await onCreateBook(newTitle, newAuthor || undefined)
    setShowNewBook(false)
    setNewTitle('')
    setNewAuthor('')
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    onStart(selectedBookId, Number(startPage))
  }

  return (
    <div className="reading-start-form">
      <h2>Начать чтение</h2>
      {showNewBook ? (
        <form onSubmit={handleNewBook}>
          <input placeholder="Название книги" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required />
          <input placeholder="Автор (необязательно)" value={newAuthor} onChange={(e) => setNewAuthor(e.target.value)} />
          <button type="submit">Добавить книгу</button>
          <button type="button" onClick={() => setShowNewBook(false)}>Отмена</button>
        </form>
      ) : (
        <form onSubmit={handleSubmit}>
          <label>Книга</label>
          <select value={selectedBookId} onChange={(e) => setSelectedBookId(e.target.value)}>
            {books.map((book) => (
              <option key={book.id} value={book.id}>{book.title}</option>
            ))}
          </select>
          <button type="button" onClick={() => setShowNewBook(true)}>+ Новая книга</button>
          <label>Начальная страница</label>
          <input type="number" min={0} value={startPage} onChange={(e) => setStartPage(e.target.value)} required />
          <button type="submit" disabled={!selectedBookId || !startPage}>Начать</button>
          <button type="button" onClick={onCancel}>Отмена</button>
        </form>
      )}
    </div>
  )
}
