import { useState, useEffect, useRef } from 'react'
import { Search } from 'lucide-react'
import { useGlobalSearch } from '../../hooks/useGlobalSearch'
import { SearchResultsDropdown } from './SearchResultsDropdown'

interface SearchInputProps {
  placeholder?: string
}

export function SearchInput({ placeholder = 'Поиск продуктов, блюд, партий...' }: SearchInputProps) {
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const { data, isLoading, isError, error } = useGlobalSearch(query)

  const allItems = data
    ? [...data.results.products, ...data.results.batches, ...data.results.dishes]
    : []

  useEffect(() => {
    if (!isOpen || !allItems.length) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((prev) => (prev + 1) % allItems.length)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((prev) => (prev - 1 + allItems.length) % allItems.length)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const item = allItems[activeIndex]
        if (item) {
          onSelect(item)
        }
      } else if (e.key === 'Escape') {
        setIsOpen(false)
        setQuery('')
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, query, allItems, activeIndex])

  const onSelect = (item: {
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
  }) => {
    setQuery(item.name || item.batch_number || item.code || '')
    setIsOpen(false)

    if (item.type === 'product') {
      window.location.href = `/warehouse?product_id=${item.id}`
    } else if (item.type === 'batch') {
      window.location.href = `/warehouse?batch_id=${item.id}`
    } else if (item.type === 'dish') {
      window.location.href = `/recipes?dish_id=${item.id}`
    }
  }

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (inputRef.current && !inputRef.current.contains(event.target as Node)) {
        if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
          setIsOpen(false)
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value)
    if (e.target.value.length >= 2) {
      setIsOpen(true)
      setActiveIndex(0)
    } else {
      setIsOpen(false)
    }
  }

  const handleFocus = () => {
    if (query.length >= 2 && data) {
      setIsOpen(true)
    }
  }

  return (
    <div className="relative w-full">
      <div className="relative w-full">
        <input
          ref={inputRef}
          type="search"
          placeholder={placeholder}
          value={query}
          onChange={handleInputChange}
          onFocus={handleFocus}
          onBlur={() => {
            setTimeout(() => setIsOpen(false), 200)
          }}
          className="input pl-10 pr-4 py-2 text-sm w-full border-b-2 border-border focus-within:border-primary transition-colors"
          aria-label="Поиск"
        />
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-muted pointer-events-none z-10" strokeWidth={2} />
      </div>

      {isOpen && query.length >= 2 && (
        <SearchResultsDropdown
          results={data as any}
          isLoading={isLoading}
          isError={isError}
          error={error || ''}
          activeIndex={activeIndex}
          onSelect={onSelect}
          onClose={() => setIsOpen(false)}
        />
      )}
    </div>
  )
}
