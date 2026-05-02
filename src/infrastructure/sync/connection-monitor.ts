type Listener = (online: boolean) => void

export class ConnectionMonitor {
  private listeners = new Set<Listener>()
  private onlineHandler = () => this.notify(true)
  private offlineHandler = () => this.notify(false)
  private started = false

  isOnline(): boolean {
    return navigator.onLine
  }

  start(): void {
    if (this.started) return
    window.addEventListener('online', this.onlineHandler)
    window.addEventListener('offline', this.offlineHandler)
    this.started = true
  }

  stop(): void {
    if (!this.started) return
    window.removeEventListener('online', this.onlineHandler)
    window.removeEventListener('offline', this.offlineHandler)
    this.started = false
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private notify(online: boolean): void {
    this.listeners.forEach((l) => l(online))
  }
}
