import { useBooks } from '@/presentation/hooks/use-books'
import { BookList } from '@/presentation/components/book-list'
import { useState } from 'react'
import { Link } from 'react-router-dom'

export function BooksPage() {
  const { activeBooks, finishedBooks, createBook, finishBook } = useBooks()
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')

  async function handleAdd() {
    if (!title) return
    await createBook(title, author || undefined)
    setTitle('')
    setAuthor('')
  }

  return (
    <div className="books-page">
      <h2>Книги</h2>
      <Link to="/">Назад</Link>
      <div className="books-add">
        <input placeholder="Название" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input placeholder="Автор" value={author} onChange={(e) => setAuthor(e.target.value)} />
        <button onClick={handleAdd} disabled={!title}>Добавить</button>
      </div>
      <h3>Читаю</h3>
      <BookList books={activeBooks} onFinish={finishBook} />
      {finishedBooks.length > 0 && (
        <>
          <h3>Прочитано</h3>
          <BookList books={finishedBooks} />
        </>
      )}
    </div>
  )
}
