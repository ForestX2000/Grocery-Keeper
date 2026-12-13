import { SearchItem } from './SearchItem'

interface SearchGroupItem {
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

interface SearchResultsDropdownProps {
  results: {
    products: SearchGroupItem[]
    batches: SearchGroupItem[]
    dishes: SearchGroupItem[]
  } | null
  isLoading: boolean
  isError: boolean
  error: string | null
  activeIndex: number
  onSelect: (item: SearchGroupItem) => void
  onClose: () => void
}

export function SearchResultsDropdown({
  results,
  isLoading,
  isError,
  error,
  activeIndex,
  onSelect,
  onClose,
}: SearchResultsDropdownProps) {
  if (isError) {
    return (
      <div className="absolute z-50 w-full mt-2 rounded-lg border border-red-200 bg-red-50 dark:border-red-700 dark:bg-red-900/20 p-3 shadow-lg">
        <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
        <button
          type="button"
          className="mt-2 text-xs font-medium text-blue-500 dark:text-blue-400 hover:underline"
          onClick={onClose}
        >
          Повторить
        </button>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="absolute z-50 w-full mt-2 rounded-lg border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900 p-4 shadow-lg">
        <div className="flex items-center justify-center gap-2 py-4">
          <svg
            className="animate-spin h-4 w-4 text-gray-500 dark:text-gray-400"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938V12a6 6 0 016-6 6 6 0 016 6v1.932A7.962 7.962 0 0113.897 12H16c-2.63 0-5.067-1.584-6.086-3.891"
            />
          </svg>
          <span className="text-xs text-gray-500 dark:text-gray-400">Поиск…</span>
        </div>
      </div>
    )
  }

  if (!results) return null

  const { products, batches, dishes } = results
  const hasResults = products.length > 0 || batches.length > 0 || dishes.length > 0

  if (!hasResults) {
    return (
      <div className="absolute z-50 w-full mt-2 rounded-lg border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900 p-4 shadow-lg">
        <div className="flex flex-col items-center justify-center py-4 text-center">
          <svg
            className="w-8 h-8 text-gray-400 dark:text-gray-600 mx-auto mb-2"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <p className="text-sm font-medium text-gray-900 dark:text-white">Ничего не найдено</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Попробуйте другой запрос</p>
        </div>
      </div>
    )
  }

  const allItems: SearchGroupItem[] = [...products, ...batches, ...dishes]

  return (
    <div className="absolute z-50 w-full mt-2 rounded-lg border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900 shadow-lg">
      {products.length > 0 && (
        <div>
          <h3 className="px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
            Продукты
          </h3>
          <div>
            {products.map((item, i) => (
              <SearchItem
                key={item.id}
                item={item}
                isActive={activeIndex === i}
                onSelect={() => onSelect(item)}
              />
            ))}
          </div>
        </div>
      )}
      {batches.length > 0 && (
        <div>
          <h3 className="px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
            Партии
          </h3>
          <div>
            {batches.map((item, i) => (
              <SearchItem
                key={item.id}
                item={item}
                isActive={activeIndex === products.length + i}
                onSelect={() => onSelect(item)}
              />
            ))}
          </div>
        </div>
      )}
      {dishes.length > 0 && (
        <div>
          <h3 className="px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
            Блюда
          </h3>
          <div>
            {dishes.map((item, i) => (
              <SearchItem
                key={item.id}
                item={item}
                isActive={activeIndex === products.length + batches.length + i}
                onSelect={() => onSelect(item)}
              />
            ))}
          </div>
        </div>
      )}
      {allItems.length === 0 && (
        <div className="px-3 py-4 text-center text-xs text-gray-500 dark:text-gray-400">
          Ничего не найдено
        </div>
      )}
    </div>
  )
}
