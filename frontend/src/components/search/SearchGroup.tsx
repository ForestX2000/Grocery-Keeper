import { SearchItem } from './SearchItem'

interface SearchGroupProps {
  title: string
  items: {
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
  }[]
  activeIndex: number
  offset: number
  onSelect: (item: {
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
  }) => void
}

export function SearchGroup({ title, items, activeIndex, offset, onSelect }: SearchGroupProps) {
  return (
    <div>
      <h3 className="px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
        {title}
      </h3>
      <div>
        {items.map((item, i) => {
          const globalIndex = offset + i
          return (
            <SearchItem
              key={item.id}
              item={item}
              isActive={activeIndex === globalIndex}
              onSelect={() => onSelect(item)}
            />
          )
        })}
      </div>
    </div>
  )
}
