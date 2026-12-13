import { clsx } from 'clsx'
import { Package, Tag, ChefHat } from 'lucide-react'

interface SearchItemProps {
  item: {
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
  isActive: boolean
  onSelect: () => void
}

export function SearchItem({ item, isActive, onSelect }: SearchItemProps) {
  const getIcon = () => {
    switch (item.type) {
      case 'product':
        return <Package className="w-4 h-4 text-gray-500" />
      case 'batch':
        return <Tag className="w-4 h-4 text-gray-500" />
      case 'dish':
        return <ChefHat className="w-4 h-4 text-gray-500" />
      default:
        return <Package className="w-4 h-4 text-gray-500" />
    }
  }

  const getExpiryBadge = () => {
    if (!item.days_until_expiry || item.days_until_expiry === null) return null

    const days = item.days_until_expiry
    if (days < 0) {
      return <span className="text-xs font-bold text-red-500">Просрочено</span>
    }
    if (days < 3) {
      return <span className="text-xs font-bold text-red-500">{days} дн.</span>
    }
    if (days < 7) {
      return <span className="text-xs font-bold text-yellow-500">{days} дн.</span>
    }
    return <span className="text-xs text-gray-500">{days} дн.</span>
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      className={clsx(
        'w-full flex items-center gap-3 px-3 py-2 text-left transition-colors cursor-pointer',
        isActive ? 'bg-blue-50 dark:bg-blue-900/20' : 'hover:bg-gray-100 dark:hover:bg-gray-800',
      )}
    >
      <div className="flex-shrink-0">{getIcon()}</div>
      <div className="flex-1 min-w-0">
        {item.type === 'product' && (
          <>
            <div className="flex items-center gap-2">
              <span className="font-medium text-gray-900 dark:text-white">{item.name}</span>
              {item.code && (
                <span className="text-xs font-mono text-gray-500 dark:text-gray-400 bg-gray-200 dark:bg-gray-700 px-1.5 py-0.5 rounded">
                  {item.code}
                </span>
              )}
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {item.category || ''}
            </span>
          </>
        )}
        {item.type === 'batch' && (
          <>
            <span className="font-medium text-gray-900 dark:text-white">{item.product_name}</span>
            <span className="text-xs font-mono text-gray-500 dark:text-gray-400">
              {item.batch_number}
            </span>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {item.quantity_remaining} {item.unit}
              </span>
              {getExpiryBadge()}
            </div>
          </>
        )}
        {item.type === 'dish' && (
          <>
            <div className="flex items-center gap-2">
              <span className="font-medium text-gray-900 dark:text-white">{item.name}</span>
              <span className="text-xs font-mono text-gray-500 dark:text-gray-400 bg-gray-200 dark:bg-gray-700 px-1.5 py-0.5 rounded">
                {item.code}
              </span>
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {item.category || ''}
            </span>
          </>
        )}
      </div>
    </button>
  )
}
