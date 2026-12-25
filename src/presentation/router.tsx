import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useUserSettings } from '@/presentation/hooks/use-user-settings'
import { LoginPage } from '@/presentation/pages/login-page'
import { RegisterPage } from '@/presentation/pages/register-page'
import { WelcomePage } from '@/presentation/pages/welcome-page'
import { ReadingPage } from '@/presentation/pages/reading-page'
import { OnboardingFlowPage } from '@/presentation/pages/onboarding-flow-page'
import { ProfilePage } from '@/presentation/pages/profile-page'
import { TrashPage } from '@/presentation/pages/trash-page'
import { LibraryPage } from '@/presentation/pages/library-page'
import { BookDetailPage } from '@/presentation/pages/book-detail-page'
import { ProgressPage } from '@/presentation/pages/progress-page'
import { BottomNav } from '@/presentation/components/bottom-nav'
import { TopAppBar } from '@/presentation/components/top-app-bar'
import { ReadingTimerProvider } from '@/presentation/providers/reading-timer-provider'
import { MiniPlayer } from '@/presentation/components/mini-player'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const { welcomeSeen, loading: settingsLoading } = useUserSettings()

  if (authLoading || settingsLoading) return <div className="loading">Загрузка...</div>
  if (!user) return <Navigate to="/login" replace />
  if (welcomeSeen === false) return <Navigate to="/welcome" replace />

  return (
    <ReadingTimerProvider>
      <TopAppBar />
      {children}
      <MiniPlayer />
      <BottomNav />
    </ReadingTimerProvider>
  )
}

function GuestRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="loading">Загрузка...</div>
  if (user) return <Navigate to="/" replace />
  return <>{children}</>
}

function WelcomeRoute({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const { welcomeSeen, loading: settingsLoading } = useUserSettings()

  if (authLoading || settingsLoading) return <div className="loading">Загрузка...</div>
  if (!user) return <Navigate to="/login" replace />
  if (welcomeSeen === true) return <Navigate to="/" replace />

  return <>{children}</>
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
        <Route path="/welcome" element={<WelcomeRoute><WelcomePage /></WelcomeRoute>} />
        <Route path="/onboarding" element={<ProtectedRoute><OnboardingFlowPage /></ProtectedRoute>} />
        <Route path="/" element={<ProtectedRoute><ReadingPage /></ProtectedRoute>} />
        <Route path="/library" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />
        <Route path="/progress" element={<ProtectedRoute><ProgressPage /></ProtectedRoute>} />
        <Route path="/book/:bookId" element={<ProtectedRoute><BookDetailPage /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="/trash" element={<ProtectedRoute><TrashPage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
