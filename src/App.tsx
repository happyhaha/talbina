import { AuthProvider } from '@/presentation/providers/auth-provider'
import { AppProvider } from '@/presentation/providers/app-provider'
import { UserSettingsProvider } from '@/presentation/hooks/use-user-settings'
import { AppRouter } from '@/presentation/router'
import { useTheme } from '@/presentation/hooks/use-theme'
import { UpdatePrompt } from '@/presentation/components/update-prompt'
import { SyncBanner } from '@/presentation/components/sync-banner'

function ThemeInit() {
  useTheme()
  return null
}

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <UserSettingsProvider>
          <ThemeInit />
          <UpdatePrompt />
          <SyncBanner />
          <AppRouter />
        </UserSettingsProvider>
      </AppProvider>
    </AuthProvider>
  )
}
