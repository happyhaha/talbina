import { describe, it, expect } from 'vitest'
import { createPendingWrite, incrementRetry } from './pending-write'

describe('createPendingWrite', () => {
  it('создаёт запись с уникальным id и текущим временем', () => {
    const before = Date.now()
    const pw = createPendingWrite('session.save', { id: 's1' })
    const after = Date.now()
    expect(pw.id).toBeTruthy()
    expect(pw.type).toBe('session.save')
    expect(pw.payload).toEqual({ id: 's1' })
    expect(pw.retries).toBe(0)
    expect(pw.lastError).toBeNull()
    expect(pw.createdAt).toBeGreaterThanOrEqual(before)
    expect(pw.createdAt).toBeLessThanOrEqual(after)
  })

  it('генерирует разные id для каждого вызова', () => {
    const a = createPendingWrite('session.save', {})
    const b = createPendingWrite('session.save', {})
    expect(a.id).not.toBe(b.id)
  })
})

describe('incrementRetry', () => {
  it('увеличивает retries и сохраняет lastError', () => {
    const pw = createPendingWrite('session.save', {})
    const updated = incrementRetry(pw, 'network failure')
    expect(updated.retries).toBe(1)
    expect(updated.lastError).toBe('network failure')
    expect(updated.id).toBe(pw.id)
  })

  it('не мутирует оригинал', () => {
    const pw = createPendingWrite('session.save', {})
    incrementRetry(pw, 'err')
    expect(pw.retries).toBe(0)
    expect(pw.lastError).toBeNull()
  })
})
