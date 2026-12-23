import { useState } from 'react'
import { Icon } from '@/presentation/components/icon'

interface BookQuizProps {
  onComplete: (title: string, author: string, totalPages: number, currentPage: number) => void
  onCancel: () => void
}

type Step = 'title' | 'author' | 'pages' | 'started' | 'current-page'

const STEPS: Step[] = ['title', 'author', 'pages', 'started', 'current-page']

function StepIndicator({ current }: { current: Step }) {
  const total = 5
  const idx = STEPS.indexOf(current) + 1
  return (
    <div className="flex items-center gap-2 justify-center">
      {Array.from({ length: total }, (_, i) => (
        <div
          key={i}
          className="h-1.5 w-8 rounded-full transition-all"
          style={{
            backgroundColor: i < idx ? 'var(--color-primary)' : '#d1d5db',
          }}
        />
      ))}
    </div>
  )
}

export function BookQuiz({ onComplete, onCancel }: BookQuizProps) {
  const [step, setStep] = useState<Step>('title')
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [totalPages, setTotalPages] = useState('')
  const [currentPage, setCurrentPage] = useState('')

  function handleStartedChoice(alreadyReading: boolean) {
    if (alreadyReading) {
      setStep('current-page')
    } else {
      onComplete(title.trim(), author.trim(), Number(totalPages), 0)
    }
  }

  function handleCurrentPageSubmit() {
    onComplete(title.trim(), author.trim(), Number(totalPages), Number(currentPage))
  }

  const trimmedAuthor = author.trim()
  const bookSummary = trimmedAuthor ? `${title.trim()} — ${trimmedAuthor}` : title.trim()

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4">
      <div className="w-full max-w-md mb-8">
        <StepIndicator current={step} />
      </div>
      {/* Step: Title */}
      {step === 'title' && (
        <div className="w-full max-w-md space-y-8 text-center">
          <div>
            <Icon name="auto_stories" className="text-primary text-4xl mb-4 mx-auto" />
            <h2 className="font-headline text-2xl font-bold text-on-surface tracking-tight">Как называется книга?</h2>
          </div>
          <input
            className="w-full bg-surface-container-lowest border-none rounded-xl py-4 px-6 text-lg font-medium focus:ring-2 focus:ring-primary-container text-on-surface placeholder-on-surface-variant/30 transition-all text-center"
            placeholder="Название книги"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />
          <div className="flex gap-3">
            <button onClick={onCancel} className="flex-1 h-14 bg-surface-container-high text-primary font-bold rounded-xl active:scale-95 transition-transform">
              Отмена
            </button>
            <button
              onClick={() => setStep('author')}
              disabled={!title.trim()}
              className="flex-[2] h-14 bg-gradient-to-r from-primary to-primary-container text-on-primary font-bold rounded-xl shadow-lg active:scale-95 transition-transform disabled:opacity-40"
            >
              Далее
            </button>
          </div>
        </div>
      )}

      {/* Step: Author */}
      {step === 'author' && (
        <div className="w-full max-w-md space-y-8 text-center">
          <div>
            <Icon name="person" className="text-primary text-4xl mb-4 mx-auto" />
            <h2 className="font-headline text-2xl font-bold text-on-surface tracking-tight">Кто автор?</h2>
            <p className="text-on-surface-variant text-sm mt-2">{title.trim()}</p>
          </div>
          <input
            className="w-full bg-surface-container-lowest border-none rounded-xl py-4 px-6 text-lg font-medium focus:ring-2 focus:ring-primary-container text-on-surface placeholder-on-surface-variant/30 transition-all text-center"
            placeholder="Автор книги (необязательно)"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            autoFocus
          />
          <div className="flex gap-3">
            <button onClick={() => setStep('title')} className="flex-1 h-14 bg-surface-container-high text-primary font-bold rounded-xl active:scale-95 transition-transform">
              Назад
            </button>
            <button
              onClick={() => setStep('pages')}
              className="flex-[2] h-14 bg-gradient-to-r from-primary to-primary-container text-on-primary font-bold rounded-xl shadow-lg active:scale-95 transition-transform disabled:opacity-40"
            >
              Далее
            </button>
          </div>
        </div>
      )}

      {/* Step: Total pages */}
      {step === 'pages' && (
        <div className="w-full max-w-md space-y-8 text-center">
          <div>
            <Icon name="menu_book" className="text-primary text-4xl mb-4 mx-auto" />
            <h2 className="font-headline text-2xl font-bold text-on-surface tracking-tight">Сколько в ней страниц?</h2>
            <p className="text-on-surface-variant text-sm mt-2">{bookSummary}</p>
          </div>
          <input
            className="w-full bg-surface-container-lowest border-none rounded-xl py-4 px-6 text-3xl font-bold focus:ring-2 focus:ring-primary-container text-on-surface placeholder-on-surface-variant/30 transition-all text-center"
            placeholder="0"
            type="number"
            min={1}
            value={totalPages}
            onChange={(e) => setTotalPages(e.target.value)}
            autoFocus
          />
          <div className="flex gap-3">
            <button onClick={() => setStep('author')} className="flex-1 h-14 bg-surface-container-high text-primary font-bold rounded-xl active:scale-95 transition-transform">
              Назад
            </button>
            <button
              onClick={() => setStep('started')}
              disabled={!totalPages || Number(totalPages) < 1}
              className="flex-[2] h-14 bg-gradient-to-r from-primary to-primary-container text-on-primary font-bold rounded-xl shadow-lg active:scale-95 transition-transform disabled:opacity-40"
            >
              Далее
            </button>
          </div>
        </div>
      )}

      {/* Step: Already started? */}
      {step === 'started' && (
        <div className="w-full max-w-md space-y-8 text-center">
          <div>
            <Icon name="bookmark" className="text-primary text-4xl mb-4 mx-auto" />
            <h2 className="font-headline text-2xl font-bold text-on-surface tracking-tight">Вы её уже начали читать?</h2>
            <p className="text-on-surface-variant text-sm mt-2">{bookSummary} — {totalPages} стр.</p>
          </div>
          <div className="flex flex-col gap-3">
            <button
              onClick={() => handleStartedChoice(false)}
              className="w-full py-4 bg-surface-container-lowest border border-outline-variant/15 rounded-xl font-semibold text-on-surface hover:bg-surface-container-low transition-colors active:scale-[0.98]"
            >
              Только начинаю
            </button>
            <button
              onClick={() => handleStartedChoice(true)}
              className="w-full py-4 bg-surface-container-lowest border border-outline-variant/15 rounded-xl font-semibold text-on-surface hover:bg-surface-container-low transition-colors active:scale-[0.98]"
            >
              Уже читаю
            </button>
          </div>
          <button onClick={() => setStep('pages')} className="text-sm text-on-surface-variant hover:text-primary transition-colors">
            Назад
          </button>
        </div>
      )}

      {/* Step: Current page */}
      {step === 'current-page' && (
        <div className="w-full max-w-md space-y-8 text-center">
          <div>
            <Icon name="bookmark_added" className="text-primary text-4xl mb-4 mx-auto" />
            <h2 className="font-headline text-2xl font-bold text-on-surface tracking-tight">На какой вы странице?</h2>
            <p className="text-on-surface-variant text-sm mt-2">{title.trim()} — {totalPages} стр.</p>
          </div>
          <input
            className="w-full bg-surface-container-lowest border-none rounded-xl py-4 px-6 text-3xl font-bold focus:ring-2 focus:ring-primary-container text-on-surface placeholder-on-surface-variant/30 transition-all text-center"
            placeholder="0"
            type="number"
            min={0}
            max={Number(totalPages) - 1}
            value={currentPage}
            onChange={(e) => setCurrentPage(e.target.value)}
            autoFocus
          />
          <div className="flex gap-3">
            <button onClick={() => setStep('started')} className="flex-1 h-14 bg-surface-container-high text-primary font-bold rounded-xl active:scale-95 transition-transform">
              Назад
            </button>
            <button
              onClick={handleCurrentPageSubmit}
              disabled={currentPage === '' || Number(currentPage) < 0 || Number(currentPage) >= Number(totalPages)}
              className="flex-[2] h-14 bg-gradient-to-r from-primary to-primary-container text-on-primary font-bold rounded-xl shadow-lg active:scale-95 transition-transform disabled:opacity-40"
            >
              Готово
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
