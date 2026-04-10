import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest'
import { setupTestUser, teardownTestUser, cleanupTestData, getTestUserId, sessionRepo, activityRepo, bookRepo } from './helpers'
import { createBookUseCase, createFinishedBookUseCase, finishBookUseCase, updateBookUseCase, deleteBookUseCase } from '@/application/usecases/manage-book'
import { startTimer } from '@/application/usecases/start-timer'
import { stopTimer } from '@/application/usecases/stop-timer'
import { createReadingDetails } from '@/domain/entities/reading-details'
import { addSystemActivityUseCase } from '@/application/usecases/add-system-activity'

beforeAll(async () => { await setupTestUser() })
afterAll(async () => { await teardownTestUser() })
afterEach(async () => { await cleanupTestData() })

describe('Book flow', () => {
  it('7. создать книгу (reading)', async () => {
    const book = await createBookUseCase(bookRepo, {
      userId: getTestUserId(),
      title: 'Война и мир',
      author: 'Толстой',
      totalPages: 1225,
      initialPage: 50,
    })

    const fromDb = await bookRepo.getById(book.id)
    expect(fromDb).not.toBeNull()
    expect(fromDb!.title).toBe('Война и мир')
    expect(fromDb!.author).toBe('Толстой')
    expect(fromDb!.totalPages).toBe(1225)
    expect(fromDb!.initialPage).toBe(50)
    expect(fromDb!.status).toBe('reading')
  })

  it('8. создать завершённую книгу', async () => {
    const book = await createFinishedBookUseCase(bookRepo, {
      userId: getTestUserId(),
      title: 'Мастер и Маргарита',
      author: 'Булгаков',
      rating: 9,
      readMonth: 3,
      readYear: 2026,
      note: 'Шедевр',
    })

    const fromDb = await bookRepo.getById(book.id)
    expect(fromDb).not.toBeNull()
    expect(fromDb!.status).toBe('finished')
    expect(fromDb!.finishedAt).not.toBeNull()
    expect(fromDb!.rating).toBe(9)
    expect(fromDb!.readMonth).toBe(3)
    expect(fromDb!.readYear).toBe(2026)
    expect(fromDb!.note).toBe('Шедевр')
  })

  it('9. завершить книгу + рейтинг', async () => {
    const book = await createBookUseCase(bookRepo, {
      userId: getTestUserId(),
      title: 'Книга',
      totalPages: 200,
    })

    await finishBookUseCase(bookRepo, book.id)
    const finished = await bookRepo.getById(book.id)
    expect(finished!.status).toBe('finished')
    expect(finished!.finishedAt).not.toBeNull()

    await updateBookUseCase(bookRepo, book.id, { rating: 8, readMonth: 4, readYear: 2026 })
    const rated = await bookRepo.getById(book.id)
    expect(rated!.rating).toBe(8)
    expect(rated!.readMonth).toBe(4)
    expect(rated!.readYear).toBe(2026)
  })

  it('10. обновить книгу', async () => {
    const book = await createBookUseCase(bookRepo, {
      userId: getTestUserId(),
      title: 'Старое название',
      author: 'Старый автор',
    })

    await updateBookUseCase(bookRepo, book.id, {
      title: 'Новое название',
      author: 'Новый автор',
      note: 'Заметка',
    })

    const fromDb = await bookRepo.getById(book.id)
    expect(fromDb!.title).toBe('Новое название')
    expect(fromDb!.author).toBe('Новый автор')
    expect(fromDb!.note).toBe('Заметка')
    expect(fromDb!.status).toBe('reading')
  })

  it('10b. обновить обложку книги', async () => {
    const book = await createBookUseCase(bookRepo, {
      userId: getTestUserId(),
      title: 'Книга с обложкой',
    })

    await bookRepo.updateCoverUrl(book.id, 'https://example.com/cover.jpg')

    const fromDb = await bookRepo.getById(book.id)
    expect(fromDb!.coverUrl).toBe('https://example.com/cover.jpg')
    expect(fromDb!.title).toBe('Книга с обложкой')
  })

  it('10c. фильтрация книг по статусу', async () => {
    await createBookUseCase(bookRepo, { userId: getTestUserId(), title: 'Reading 1' })
    await createBookUseCase(bookRepo, { userId: getTestUserId(), title: 'Reading 2' })
    await createFinishedBookUseCase(bookRepo, { userId: getTestUserId(), title: 'Finished 1', readMonth: 1, readYear: 2026 })

    const reading = await bookRepo.getByStatus(getTestUserId(), 'reading')
    expect(reading).toHaveLength(2)

    const finished = await bookRepo.getByStatus(getTestUserId(), 'finished')
    expect(finished).toHaveLength(1)
  })

  it('10d. получить все книги пользователя', async () => {
    await createBookUseCase(bookRepo, { userId: getTestUserId(), title: 'Book 1' })
    await createBookUseCase(bookRepo, { userId: getTestUserId(), title: 'Book 2' })
    await createFinishedBookUseCase(bookRepo, { userId: getTestUserId(), title: 'Book 3', readMonth: 1, readYear: 2026 })

    const all = await bookRepo.getAll(getTestUserId())
    expect(all).toHaveLength(3)
  })

  it('11. удалить книгу → reading_details тоже удалены', async () => {
    const activity = await addSystemActivityUseCase(activityRepo, getTestUserId(), 'Чтение')
    const book = await createBookUseCase(bookRepo, {
      userId: getTestUserId(),
      title: 'Удаляемая книга',
      totalPages: 100,
    })

    const session = await startTimer(sessionRepo, { userId: getTestUserId(), activityId: activity.id })
    await sessionRepo.saveReadingDetails(createReadingDetails({
      sessionId: session.id,
      bookId: book.id,
      startPage: 0,
      endPage: 50,
      comment: null,
    }))
    await stopTimer(sessionRepo, { userId: getTestUserId() })

    await deleteBookUseCase(bookRepo, book.id)

    const fromDb = await bookRepo.getById(book.id)
    expect(fromDb).toBeNull()
    const details = await sessionRepo.getReadingDetails(session.id)
    expect(details).toBeNull()
  })
})
