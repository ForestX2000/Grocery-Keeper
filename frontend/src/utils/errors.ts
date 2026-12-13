import { AxiosError } from 'axios'

export function getApiErrorMessage(error: unknown, fallback = 'Произошла ошибка'): string {
  if (error instanceof AxiosError) {
    const detail = error.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) {
      return detail
        .map((item) => item?.msg || item?.message)
        .filter(Boolean)
        .join('; ') || fallback
    }
    if (!error.response) return 'Сервер недоступен. Проверьте соединение.'
    return fallback
  }
  return error instanceof Error ? error.message : fallback
}
