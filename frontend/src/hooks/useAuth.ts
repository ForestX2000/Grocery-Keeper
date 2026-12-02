import { useAuthStore } from '../store/authStore'
import { useRouter } from 'react-router-dom'
import { useCallback } from 'react'

export function useAuth() {
  const { user, isAuthenticated, isLoading, error, login, logout, refreshAccessToken, initializeAuth, clearError } = useAuthStore()
  const router = useRouter()

  const handleLogin = useCallback(async (email: string, password: string) => {
    await login({ email, password })
    router.navigate('/dashboard')
  }, [login, router])

  const handleLogout = useCallback(() => {
    logout()
    router.navigate('/login')
  }, [logout, router])

  const hasRole = useCallback((roles: RoleEnum | RoleEnum[]) => {
    if (!user) return false
    const roleArray = Array.isArray(roles) ? roles : [roles]
    return roleArray.includes(user.role)
  }, [user])

  return {
    user,
    isAuthenticated,
    isLoading,
    error,
    login: handleLogin,
    logout: handleLogout,
    refreshToken: refreshAccessToken,
    initializeAuth,
    clearError,
    hasRole,
  }
}

export type RoleEnum = 'admin' | 'manager' | 'storekeeper' | 'cook'