import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { ConnectionMonitor } from './connection-monitor'

describe('ConnectionMonitor', () => {
  let monitor: ConnectionMonitor

  beforeEach(() => {
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true, writable: true })
    monitor = new ConnectionMonitor()
  })

  afterEach(() => monitor.stop())

  it('isOnline отражает navigator.onLine на старте', () => {
    expect(monitor.isOnline()).toBe(true)
  })

  it('isOnline отражает navigator.onLine = false', () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true, writable: true })
    expect(monitor.isOnline()).toBe(false)
  })

  it('subscribe вызывается при offline event', () => {
    const cb = vi.fn()
    monitor.start()
    monitor.subscribe(cb)
    window.dispatchEvent(new Event('offline'))
    expect(cb).toHaveBeenCalledWith(false)
  })

  it('subscribe вызывается при online event', () => {
    const cb = vi.fn()
    monitor.start()
    monitor.subscribe(cb)
    window.dispatchEvent(new Event('online'))
    expect(cb).toHaveBeenCalledWith(true)
  })

  it('unsubscribe возвращаемый callback отписывает листенер', () => {
    const cb = vi.fn()
    monitor.start()
    const unsub = monitor.subscribe(cb)
    unsub()
    window.dispatchEvent(new Event('online'))
    expect(cb).not.toHaveBeenCalled()
  })

  it('start идемпотентен — повторный вызов не дублирует listeners', () => {
    const cb = vi.fn()
    monitor.start()
    monitor.start()
    monitor.subscribe(cb)
    window.dispatchEvent(new Event('online'))
    expect(cb).toHaveBeenCalledTimes(1)
  })

  it('stop отписывает window listeners', () => {
    const cb = vi.fn()
    monitor.start()
    monitor.subscribe(cb)
    monitor.stop()
    window.dispatchEvent(new Event('online'))
    expect(cb).not.toHaveBeenCalled()
  })
})
