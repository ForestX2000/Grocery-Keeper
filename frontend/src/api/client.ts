import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { useAuthStore } from '../store/authStore'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1'

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
})

// Request interceptor - add auth token
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const { accessToken } = useAuthStore.getState()
    if (accessToken && config.headers) {
      config.headers.Authorization = `Bearer ${accessToken}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor - handle token refresh
let isRefreshing = false
let failedQueue: Array<{
  resolve: (token: string) => void
  reject: (error: Error) => void
}> = []

const processQueue = (error: Error | null, token: string | null = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error)
    else resolve(token!)
  })
  failedQueue = []
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        }).then((token) => {
          originalRequest.headers!.Authorization = `Bearer ${token}`
          return api(originalRequest)
        }).catch((err) => Promise.reject(err))
      }

      originalRequest._retry = true
      isRefreshing = true

      try {
        const refreshed = await useAuthStore.getState().refreshAccessToken()
        if (refreshed) {
          const { accessToken } = useAuthStore.getState()
          processQueue(null, accessToken!)
          originalRequest.headers!.Authorization = `Bearer ${accessToken}`
          return api(originalRequest)
        }
      } catch (refreshError) {
        processQueue(refreshError as Error, null)
        useAuthStore.getState().logout()
        window.location.href = '/login'
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  }
)

// API endpoints
export const endpoints = {
  auth: {
    login: (data: { email: string; password: string }) => api.post('/auth/login', data),
    refresh: (data: { refresh_token: string }) => api.post('/auth/refresh', data),
    me: () => api.get('/auth/me'),
    register: (data: any) => api.post('/auth/register', data),
  },
  users: {
    list: (params?: any) => api.get('/users', { params }),
    get: (id: number) => api.get(`/users/${id}`),
    create: (data: any) => api.post('/users', data),
    update: (id: number, data: any) => api.patch(`/users/${id}`, data),
    delete: (id: number) => api.delete(`/users/${id}`),
  },
  categories: {
    list: (params?: any) => api.get('/products/categories', { params }),
    get: (id: number) => api.get(`/products/categories/${id}`),
    create: (data: any) => api.post('/products/categories', data),
    update: (id: number, data: any) => api.patch(`/products/categories/${id}`, data),
    delete: (id: number) => api.delete(`/products/categories/${id}`),
  },
  products: {
    list: (params?: any) => api.get('/products', { params }),
    get: (id: number) => api.get(`/products/${id}`),
    create: (data: any) => api.post('/products', data),
    update: (id: number, data: any) => api.patch(`/products/${id}`, data),
    delete: (id: number) => api.delete(`/products/${id}`),
  },
  batches: {
    list: (params?: any) => api.get('/batches', { params }),
    get: (id: number) => api.get(`/batches/${id}`),
    create: (data: any) => api.post('/batches', data),
    update: (id: number, data: any) => api.patch(`/batches/${id}`, data),
    archive: (id: number) => api.post(`/batches/${id}/archive`),
    fefo: (productId: number, needed: number) => api.get(`/batches/fefo/${productId}`, { params: { needed_quantity: needed } }),
  },
  dishes: {
    list: (params?: any) => api.get('/dishes', { params }),
    get: (id: number) => api.get(`/dishes/${id}`),
    create: (data: any) => api.post('/dishes', data),
    update: (id: number, data: any) => api.patch(`/dishes/${id}`, data),
    delete: (id: number) => api.delete(`/dishes/${id}`),
    categories: () => api.get('/dishes/categories/list'),
    recipe: {
      add: (dishId: number, data: any) => api.post(`/dishes/${dishId}/recipe`, data),
      update: (dishId: number, itemId: number, data: any) => api.patch(`/dishes/${dishId}/recipe/${itemId}`, data),
      delete: (dishId: number, itemId: number) => api.delete(`/dishes/${dishId}/recipe/${itemId}`),
    },
  },
  stock: {
    levels: (params?: any) => api.get('/stock/levels', { params }),
    movements: (params?: any) => api.get('/stock/movements', { params }),
    createMovement: (data: any) => api.post('/stock/movements', data),
    inventory: (data: any) => api.post('/stock/inventory', data),
    prepare: (data: any) => api.post('/stock/prepare', data),
    availability: (productId: number, needed: number) => api.get(`/stock/product/${productId}/availability`, { params: { needed } }),
  },
  stopList: {
    list: (params?: any) => api.get('/stop-list', { params }),
    recompute: () => api.post('/stop-list/recompute'),
    resolve: (data: any) => api.post('/stop-list/resolve', data),
    addManual: (data: any) => api.post('/stop-list/manual', data),
    removeManual: (id: number) => api.delete(`/stop-list/manual/${id}`),
  },
  recommendations: {
    get: (params?: any) => api.get('/recommendations', { params }),
    expiring: (params?: any) => api.get('/recommendations/expiring', { params }),
    priorityDishes: (params?: any) => api.get('/recommendations/priority-dishes', { params }),
  },
}

export default api