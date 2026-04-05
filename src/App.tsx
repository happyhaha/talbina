import { AuthProvider } from '@/presentation/providers/auth-provider'
import { AppProvider } from '@/presentation/providers/app-provider'
import { AppRouter } from '@/presentation/router'

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <AppRouter />
      </AppProvider>
    </AuthProvider>
  )
}
