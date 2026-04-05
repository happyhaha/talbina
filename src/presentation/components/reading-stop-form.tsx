import { useState, FormEvent } from 'react'

interface ReadingStopFormProps {
  bookTitle: string
  onStop: (endPage: number, comment: string | null) => void
}

export function ReadingStopForm({ bookTitle, onStop }: ReadingStopFormProps) {
  const [endPage, setEndPage] = useState('')
  const [comment, setComment] = useState('')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    onStop(Number(endPage), comment.trim() || null)
  }

  return (
    <div className="reading-stop-form">
      <h2>Завершить чтение</h2>
      <p>Книга: {bookTitle}</p>
      <form onSubmit={handleSubmit}>
        <label>Конечная страница</label>
        <input type="number" min={0} value={endPage} onChange={(e) => setEndPage(e.target.value)} required />
        <label>Комментарий (необязательно)</label>
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Что запомнилось?" />
        <button type="submit" disabled={!endPage}>Завершить</button>
      </form>
    </div>
  )
}
