import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { api } from '../api/client'
import type { User, LoginRequest, Token } from '../types'

interface AuthState {
  user: User | null
  accessToken: string | null
  refreshToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null

  login: (credentials: LoginRequest) => Promise<void>
  register: (userData: Partial<User> & { password: string }) => Promise<void>
  logout: () => void
  refreshAccessToken: () => Promise<boolean>
  initializeAuth: () => Promise<void>
  setUser: (user: User) => void
  clearError: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: true,
      error: null,

      login: async (credentials) => {
        set({ isLoading: true, error: null })
        try {
          const response = await api.post<Token>('/auth/login', credentials)
          const { access_token, refresh_token, expires_in } = response.data

          set({
            accessToken: access_token,
            refreshToken: refresh_token,
            isAuthenticated: true,
            isLoading: false,
          })

          // Fetch user profile
          await get().initializeAuth()
        } catch (error: any) {
          const message = error.response?.data?.detail || 'Ошибка входа'
          set({ error: message, isLoading: false, isAuthenticated: false })
          throw error
        }
      },

      register: async (userData) => {
        set({ isLoading: true, error: null })
        try {
          await api.post('/auth/register', userData)
          set({ isLoading: false })
        } catch (error: any) {
          const message = error.response?.data?.detail || 'Ошибка регистрации'
          set({ error: message, isLoading: false })
          throw error
        }
      },

      logout: () => {
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          error: null,
        })
      },

      refreshAccessToken: async () => {
        const { refreshToken } = get()
        if (!refreshToken) return false

        try {
          const response = await api.post<Token>('/auth/refresh', { refresh_token: refreshToken })
          const { access_token, refresh_token } = response.data

          set({
            accessToken: access_token,
            refreshToken: refresh_token,
          })
          return true
        } catch {
          get().logout()
          return false
        }
      },

      initializeAuth: async () => {
        const { accessToken } = get()
        if (!accessToken) {
          set({ isLoading: false })
          return
        }

        try {
          const response = await api.get<User>('/auth/me')
          set({ user: response.data, isAuthenticated: true, isLoading: false })
        } catch {
          // Try to refresh token
          const refreshed = await get().refreshAccessToken()
          if (refreshed) {
            try {
              const response = await api.get<User>('/auth/me')
              set({ user: response.data, isAuthenticated: true, isLoading: false })
            } catch {
              get().logout()
            }
          } else {
            get().logout()
          }
        }
      },

      setUser: (user) => set({ user }),

      clearError: () => set({ error: null }),
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
    }
  )
)

// Initialize on app start
if (typeof window !== 'undefined') {
  useAuthStore.getState().initializeAuth()
}