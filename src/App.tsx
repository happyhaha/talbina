import { AppProvider } from '@/presentation/providers/app-provider'
import { AppRouter } from '@/presentation/router'

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  )
}
