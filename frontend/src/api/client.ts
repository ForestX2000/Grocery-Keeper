import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { useAuthStore } from '../store/authStore'

declare module 'axios' {
  export interface AxiosRequestConfig {
    skipAuthRefresh?: boolean
  }
}

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1'

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
})

type RequestWithAuthState = InternalAxiosRequestConfig & {
  _retry?: boolean
  skipAuthRefresh?: boolean
}

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const { accessToken } = useAuthStore.getState()
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`
    }
    return config
  },
  (error) => Promise.reject(error),
)

let isRefreshing = false
let failedQueue: Array<{
  resolve: (token: string) => void
  reject: (error: Error) => void
}> = []

const processQueue = (error: Error | null, token: string | null = null) => {
  const queue = failedQueue
  failedQueue = []
  queue.forEach(({ resolve, reject }) => {
    if (error) reject(error)
    else if (token) resolve(token)
    else reject(new Error('Authentication token is unavailable'))
  })
}

const rejectSession = (error: Error) => {
  processQueue(error)
  useAuthStore.getState().logout()
  if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
    window.location.assign('/login')
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RequestWithAuthState | undefined

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      originalRequest.skipAuthRefresh
    ) {
      return Promise.reject(error)
    }

    if (isRefreshing) {
      return new Promise<string>((resolve, reject) => {
        failedQueue.push({ resolve, reject })
      }).then((token) => {
        originalRequest.headers.Authorization = `Bearer ${token}`
        return api(originalRequest)
      })
    }

    originalRequest._retry = true
    isRefreshing = true

    try {
      const refreshed = await useAuthStore.getState().refreshAccessToken()
      const { accessToken } = useAuthStore.getState()

      if (!refreshed || !accessToken) {
        const sessionError = new Error('Session expired. Please sign in again.')
        rejectSession(sessionError)
        return Promise.reject(sessionError)
      }

      processQueue(null, accessToken)
      originalRequest.headers.Authorization = `Bearer ${accessToken}`
      return api(originalRequest)
    } catch (refreshError) {
      const sessionError = refreshError instanceof Error
        ? refreshError
        : new Error('Failed to refresh the session')
      rejectSession(sessionError)
      return Promise.reject(sessionError)
    } finally {
      isRefreshing = false
    }
  },
)

export type QueryParams = Record<string, string | number | boolean | null | undefined>

// API endpoints
export const endpoints = {
  auth: {
    login: (data: { email: string; password: string }) => api.post('/auth/login', data),
    refresh: (data: { refresh_token: string }) => api.post('/auth/refresh', data),
    me: () => api.get('/auth/me'),
    register: (data: unknown) => api.post('/auth/register', data),
  },
  users: {
    list: (params?: QueryParams) => api.get('/users', { params }),
    get: (id: number) => api.get(`/users/${id}`),
    create: (data: unknown) => api.post('/users', data),
    update: (id: number, data: unknown) => api.patch(`/users/${id}`, data),
    delete: (id: number) => api.delete(`/users/${id}`),
  },
  categories: {
    list: (params?: QueryParams) => api.get('/products/categories', { params }),
    get: (id: number) => api.get(`/products/categories/${id}`),
    create: (data: unknown) => api.post('/products/categories', data),
    update: (id: number, data: unknown) => api.patch(`/products/categories/${id}`, data),
    delete: (id: number) => api.delete(`/products/categories/${id}`),
  },
  products: {
    list: (params?: QueryParams) => api.get('/products', { params }),
    get: (id: number) => api.get(`/products/${id}`),
    create: (data: unknown) => api.post('/products', data),
    update: (id: number, data: unknown) => api.patch(`/products/${id}`, data),
    delete: (id: number) => api.delete(`/products/${id}`),
  },
  batches: {
    list: (params?: QueryParams) => api.get('/batches', { params }),
    get: (id: number) => api.get(`/batches/${id}`),
    create: (data: unknown) => api.post('/batches', data),
    update: (id: number, data: unknown) => api.patch(`/batches/${id}`, data),
    archive: (id: number) => api.post(`/batches/${id}/archive`),
    fefo: (productId: number, needed: number) => api.get(`/batches/fefo/${productId}`, { params: { needed_quantity: needed } }),
  },
  dishes: {
    list: (params?: QueryParams) => api.get('/dishes', { params }),
    get: (id: number) => api.get(`/dishes/${id}`),
    create: (data: unknown) => api.post('/dishes', data),
    update: (id: number, data: unknown) => api.patch(`/dishes/${id}`, data),
    delete: (id: number) => api.delete(`/dishes/${id}`),
    categories: () => api.get('/dishes/categories/list'),
    recipe: {
      add: (dishId: number, data: unknown) => api.post(`/dishes/${dishId}/recipe`, data),
      update: (dishId: number, itemId: number, data: unknown) => api.patch(`/dishes/${dishId}/recipe/${itemId}`, data),
      delete: (dishId: number, itemId: number) => api.delete(`/dishes/${dishId}/recipe/${itemId}`),
    },
  },
  stock: {
    levels: (params?: QueryParams) => api.get('/stock/levels', { params }),
    movements: (params?: QueryParams) => api.get('/stock/movements', { params }),
    createMovement: (data: unknown) => api.post('/stock/movements', data),
    inventory: (data: unknown) => api.post('/stock/inventory', data),
    prepare: (data: unknown) => api.post('/stock/prepare', data),
    availability: (productId: number, needed: number) => api.get(`/stock/product/${productId}/availability`, { params: { needed } }),
  },
  stopList: {
    list: (params?: QueryParams) => api.get('/stop-list', { params }),
    recompute: () => api.post('/stop-list/recompute'),
    resolve: (data: unknown) => api.post('/stop-list/resolve', data),
    addManual: (data: unknown) => api.post('/stop-list/manual', data),
    removeManual: (id: number) => api.delete(`/stop-list/manual/${id}`),
  },
  recommendations: {
    get: (params?: QueryParams) => api.get('/recommendations', { params }),
    expiring: (params?: QueryParams) => api.get('/recommendations/expiring', { params }),
    priorityDishes: (params?: QueryParams) => api.get('/recommendations/priority-dishes', { params }),
  },
}

export default api
