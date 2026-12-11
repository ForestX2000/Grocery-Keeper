import { Search, X } from 'lucide-react'

interface MobileSearchOverlayProps {
  isOpen: boolean
  onClose: () => void
}

/**
 * Мобильный поиск оверлей. Заглушка под будущее подключение к API поиска.
 */
export function MobileSearchOverlay({ isOpen, onClose }: MobileSearchOverlayProps) {
  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-surface"
      aria-modal="true"
      role="dialog"
      aria-label="Поиск"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-border-light">
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted"
            strokeWidth={2}
            aria-hidden="true"
          />
          <input
            type="search"
            placeholder="Поиск..."
            className="input pl-9 pr-4 py-2 text-sm w-full"
            aria-label="Поиск"
          />
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-text-muted hover:text-primary p-2"
          aria-label="Закрыть поиск"
        >
          <X className="w-5 h-5" strokeWidth={2} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <p className="text-text-muted text-sm">Результаты поиска появятся здесь</p>
      </div>
    </div>
  )
}
