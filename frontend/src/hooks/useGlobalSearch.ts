import { useState, useEffect, useRef } from 'react'
import { api } from '../api/client'

interface SearchResult {
  id: string
  type: 'product' | 'batch' | 'dish'
  name?: string
  batch_number?: string
  product_id?: string
  product_name?: string
  quantity_remaining?: number
  unit?: string
  expires_at?: string
  days_until_expiry?: number
  expiry_status?: string
  code?: string
  sale_price?: number
  category?: string | null
  sku?: string
  recipe_items_count?: number
  is_active?: boolean
}

interface SearchResults {
  query: string
  total: number
  results: {
    products: SearchResult[]
    batches: SearchResult[]
    dishes: SearchResult[]
  }
}

interface UseGlobalSearchReturn {
  data: SearchResults | null
  isLoading: boolean
  isError: boolean
  error: string | null
}

export function useGlobalSearch(query: string): UseGlobalSearchReturn {
  const [data, setData] = useState<SearchResults | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isError, setIsError] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
    }

    if (query.length < 2) {
      setData(null)
      setIsLoading(false)
      setIsError(false)
      setError(null)
      return
    }

    setIsLoading(true)
    setIsError(false)
    setError(null)

    debounceRef.current = setTimeout(async () => {
      try {
        const response = await api.get<SearchResults>('/search', {
          params: { q: query },
        })
        setData(response.data)
        setIsLoading(false)
      } catch (err: any) {
        setIsError(true)
        setError(err.response?.data?.detail || 'Ошибка поиска')
        setIsLoading(false)
      }
    }, 300)

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
      }
    }
  }, [query])

  return { data, isLoading, isError, error }
}
