import { useEffect } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { useAuthStore } from './store/authStore'
import { Layout } from './components/layout/Layout'
import { LoginPage } from './features/auth/LoginPage'
import { APP_ROUTES } from './config/routes'
import type { RoleEnum } from './types'

function LoadingScreen() {
  return (
    <div className="flex items-center justify-center min-h-screen" role="status" aria-live="polite">
      <div className="text-center">
        <div className="animate-spin border-4 border-primary border-t-transparent rounded-full w-12 h-12 mx-auto mb-4" />
        <p className="font-body text-lg">Загрузка...</p>
      </div>
    </div>
  )
}

function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: RoleEnum[] }) {
  const { user, isAuthenticated, isLoading } = useAuthStore()

  if (isLoading) return <LoadingScreen />
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to="/dashboard" replace />

  return <>{children}</>
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthStore()

  if (isLoading) return <LoadingScreen />
  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  return <>{children}</>
}

export default function App() {
  const navigate = useNavigate()
  const initializeAuth = useAuthStore((state) => state.initializeAuth)

  useEffect(() => {
    void initializeAuth()
  }, [initializeAuth])

  // Восстанавливаем запрошенный маршрут после редиректа с 404.html (SPA fallback GitHub Pages)
  useEffect(() => {
    const saved = sessionStorage.getItem('gh-pages-redirect')
    if (saved) {
      sessionStorage.removeItem('gh-pages-redirect')
      navigate(saved, { replace: true })
    }
  }, [navigate])

  return (
    <Routes>
      <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
      <Route element={<Layout />}>
        {APP_ROUTES.map(({ path, component: Page, roles }) => (
          <Route
            key={path}
            path={path}
            element={
              <ProtectedRoute allowedRoles={roles}>
                <Page />
              </ProtectedRoute>
            }
          />
        ))}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  )
}
