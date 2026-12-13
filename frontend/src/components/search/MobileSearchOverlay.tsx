import { useState } from 'react'
import { X, Search } from 'lucide-react'

interface MobileSearchOverlayProps {
  isOpen: boolean
  onClose: () => void
}

export function MobileSearchOverlay({ isOpen, onClose }: MobileSearchOverlayProps) {
  const [query, setQuery] = useState('')

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[400] bg-white dark:bg-gray-900 flex flex-col">
      <div className="flex items-center justify-between px-4 py-4 border-b border-gray-200 dark:border-gray-700">
        <h1 className="font-medium text-gray-900 dark:text-white">Поиск</h1>
        <button
          type="button"
          className="text-text-muted hover:text-primary"
          onClick={onClose}
          aria-label="Закрыть поиск"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="p-4">
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-muted pointer-events-none z-10" strokeWidth={2} />
          <input
            type="search"
            placeholder="Поиск продуктов, блюд, партий..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input pl-10 pr-4 py-2 text-sm w-full"
            autoFocus
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <Search className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
          <p className="text-sm font-medium text-gray-900 dark:text-white">Введите запрос для поиска</p>
        </div>
      </div>
    </div>
  )
}
