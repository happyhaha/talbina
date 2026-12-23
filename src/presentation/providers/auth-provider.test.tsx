import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

const mockGetSession = vi.fn()
const mockOnAuthStateChange = vi.fn()
const mockSignOut = vi.fn()
const mockSignInWithPassword = vi.fn()
const mockSignUp = vi.fn()

vi.mock('@/infrastructure/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: () => mockGetSession(),
      onAuthStateChange: (cb: (event: string, session: unknown) => void) => mockOnAuthStateChange(cb),
      signOut: (opts?: unknown) => mockSignOut(opts),
      signInWithPassword: (creds: unknown) => mockSignInWithPassword(creds),
      signUp: (creds: unknown) => mockSignUp(creds),
    },
  },
}))

import { AuthProvider, useAuth } from './auth-provider'

function Probe() {
  const { user, loading, signOut } = useAuth()
  if (loading) return <div>loading</div>
  return (
    <div>
      <span data-testid="user">{user ? user.id : 'none'}</span>
      <button onClick={() => void signOut()}>logout</button>
    </div>
  )
}

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    value,
  })
}

describe('AuthProvider (offline resilience)', () => {
  beforeEach(() => {
    window.localStorage.clear()
    setOnline(true)
    vi.clearAllMocks()
    mockOnAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    })
  })

  afterEach(() => {
    setOnline(true)
  })

  it('keeps cached user when offline and getSession rejects', async () => {
    window.localStorage.setItem(
      'talbina.cached_user',
      JSON.stringify({ id: 'u-cached', email: 'a@b.com' }),
    )
    setOnline(false)
    mockGetSession.mockRejectedValue(new Error('Failed to fetch'))

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('u-cached')
    })
  })

  it('keeps cached user when offline and getSession returns null session', async () => {
    window.localStorage.setItem(
      'talbina.cached_user',
      JSON.stringify({ id: 'u-cached', email: 'a@b.com' }),
    )
    setOnline(false)
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null })

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('u-cached')
    })
  })

  it('explicit offline signOut clears user and cache and uses local scope', async () => {
    window.localStorage.setItem(
      'talbina.cached_user',
      JSON.stringify({ id: 'u-cached', email: 'a@b.com' }),
    )
    setOnline(false)
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null })
    mockSignOut.mockResolvedValue({ error: null })

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('u-cached')
    })

    fireEvent.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('none')
    })
    expect(window.localStorage.getItem('talbina.cached_user')).toBeNull()
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' })
  })
})
