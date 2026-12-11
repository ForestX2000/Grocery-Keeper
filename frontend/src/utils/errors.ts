import type { AxiosError } from 'axios'

/**
 * Extract a human-readable message from an Axios error (or any Error-like
 * value), falling back to ``fallback`` when nothing usable is present.
 */
export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error === null || error === undefined) {
    return fallback
  }

  // Check Axios first: AxiosError extends Error, so the generic Error branch
  // below would otherwise hide the structured backend message.
  const axiosError = error as AxiosError
  if (axiosError.isAxiosError) {
    const data: unknown = axiosError.response?.data
    if (typeof data === 'string' && data) {
      return data
    }
    if (data && typeof data === 'object') {
      const detail = (data as Record<string, unknown>).detail
      if (typeof detail === 'string' && detail) {
        return detail
      }
      const message = (data as Record<string, unknown>).message
      if (typeof message === 'string' && message) {
        return message
      }
    }
    if (axiosError.message) {
      return axiosError.message
    }
    return fallback
  }

  if (error instanceof Error) {
    return error.message
  }

  return fallback
}
