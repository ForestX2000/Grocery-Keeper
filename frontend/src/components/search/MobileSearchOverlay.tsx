import { X } from 'lucide-react'
import { Dialog } from '../ui/Dialog'
import { SearchInput } from './SearchInput'
import { SearchResults } from './SearchResults'

interface MobileSearchOverlayProps {
  query: string
  onChange: (value: string) => void
  onClose: () => void
}

export function MobileSearchOverlay({ query, onChange, onClose }: MobileSearchOverlayProps) {
  return (
    <Dialog label="Поиск" className="search-dialog" onClose={onClose}>
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border-light">
        <SearchInput
          placeholder="Поиск..."
          aria-label="Поиск"
          value={query}
          onChange={event => onChange(event.target.value)}
        />
        <button type="button" onClick={onClose} className="modal-close" aria-label="Закрыть поиск">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="overflow-y-auto">
        <SearchResults query={query} />
      </div>
    </Dialog>
  )
}
