import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '@/presentation/hooks/use-auth'
import { useUserSettings } from '@/presentation/hooks/use-user-settings'
import { LoginPage } from '@/presentation/pages/login-page'
import { RegisterPage } from '@/presentation/pages/register-page'
import { WelcomePage } from '@/presentation/pages/welcome-page'
import { HomePage } from '@/presentation/pages/home-page'
import { OnboardingPage } from '@/presentation/pages/onboarding-page'
import { OnboardingFlowPage } from '@/presentation/pages/onboarding-flow-page'
import { StatsPage } from '@/presentation/pages/stats-page'
import { ActivityDetailPage } from '@/presentation/pages/activity-detail-page'
import { ProfilePage } from '@/presentation/pages/profile-page'
import { LibraryPage } from '@/presentation/pages/library-page'
import { BookDetailPage } from '@/presentation/pages/book-detail-page'
import { ProgressPage } from '@/presentation/pages/progress-page'
import { BottomNav } from '@/presentation/components/bottom-nav'
import { TopAppBar } from '@/presentation/components/top-app-bar'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const { welcomeSeen, loading: settingsLoading } = useUserSettings()

  if (authLoading || settingsLoading) return <div className="loading">Загрузка...</div>
  if (!user) return <Navigate to="/login" replace />
  if (welcomeSeen === false) return <Navigate to="/welcome" replace />

  return (
    <>
      <TopAppBar />
      {children}
      <BottomNav />
    </>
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
        <Route path="/" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
        <Route path="/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
        <Route path="/onboarding-flow" element={<ProtectedRoute><OnboardingFlowPage /></ProtectedRoute>} />
        <Route path="/stats" element={<ProtectedRoute><StatsPage /></ProtectedRoute>} />
        <Route path="/stats/:activityId" element={<ProtectedRoute><ActivityDetailPage /></ProtectedRoute>} />
        <Route path="/library" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />
        <Route path="/book/:bookId" element={<ProtectedRoute><BookDetailPage /></ProtectedRoute>} />
        <Route path="/progress" element={<ProtectedRoute><ProgressPage /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
