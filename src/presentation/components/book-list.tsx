import { BookData } from '@/domain/types'

interface BookListProps {
  books: BookData[]
  onFinish?: (bookId: string) => void
}

export function BookList({ books, onFinish }: BookListProps) {
  return (
    <ul className="book-list">
      {books.map((book) => (
        <li key={book.id} className="book-list__item">
          <div><strong>{book.title}</strong>{book.author && <span> — {book.author}</span>}</div>
          {book.status === 'reading' && onFinish && (
            <button onClick={() => onFinish(book.id)}>Прочитана</button>
          )}
        </li>
      ))}
    </ul>
  )
}
