import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { api } from '../api/client'
import type { User, LoginRequest, Token } from '../types'
import { getApiErrorMessage } from '../utils/errors'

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
          const response = await api.post<Token>('/auth/login', credentials, {
            skipAuthRefresh: true,
          })
          const { access_token, refresh_token } = response.data

          set({
            accessToken: access_token,
            refreshToken: refresh_token,
          })
          await get().initializeAuth()
        } catch (error) {
          get().logout()
          set({ error: getApiErrorMessage(error, 'Ошибка входа') })
          throw error
        }
      },

      register: async (userData) => {
        set({ isLoading: true, error: null })
        try {
          await api.post('/auth/register', userData, { skipAuthRefresh: true })
          set({ isLoading: false })
        } catch (error) {
          set({ error: getApiErrorMessage(error, 'Ошибка регистрации'), isLoading: false })
          throw error
        }
      },

      logout: () => {
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          isLoading: false,
          error: null,
        })
      },

      refreshAccessToken: async () => {
        const { refreshToken } = get()
        if (!refreshToken) return false

        try {
          const response = await api.post<Token>(
            '/auth/refresh',
            { refresh_token: refreshToken },
            { skipAuthRefresh: true },
          )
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
          set({ isLoading: false, isAuthenticated: false, user: null })
          return
        }

        set({ isLoading: true })
        try {
          const response = await api.get<User>('/auth/me')
          set({ user: response.data, isAuthenticated: true, isLoading: false, error: null })
        } catch {
          const refreshed = await get().refreshAccessToken()
          if (!refreshed) {
            get().logout()
            return
          }

          try {
            const response = await api.get<User>('/auth/me')
            set({ user: response.data, isAuthenticated: true, isLoading: false, error: null })
          } catch {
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
    },
  ),
)
