import { useState } from 'react'
import { Search } from 'lucide-react'

/**
 * Доверхний поиск по приложению. Пока что локальный заглушка-компонент,
 * который можно легко подключить к реальному поисковому API.
 */
export function SearchInput() {
  const [query, setQuery] = useState('')

  return (
    <div className="flex-1 max-w-md">
      <div className="relative">
        <Search
          className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted"
          strokeWidth={2}
          aria-hidden="true"
        />
        <input
          type="search"
          placeholder="Поиск продуктов, блюд, партий..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="input pl-9 pr-4 py-2 text-sm w-full"
          aria-label="Поиск"
        />
      </div>
    </div>
  )
}
