import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { Product, Dish, Batch } from '../../types'
import { formatWeight, formatCurrency } from '../../utils/format'
import { formatDate } from '../../utils/date'
import { useAuthStore } from '../../store/authStore'
import { hasPermission } from '../../utils/permissions'

function useSearch<T>(path: string, search: string) {
  return useQuery({
    queryKey: ['search', path, search],
    queryFn: ({ signal }) => api.get<T[]>(path, { signal, params: { search, limit: 5 } }).then(r => r.data),
    enabled: !!search,
    retry: false,
  })
}

export function SearchResults({ query }: { query: string }) {
  const term = query.trim()
  const [search, setSearch] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(term), 250)
    return () => window.clearTimeout(timer)
  }, [term])

  const current = term === search ? search : ''
  const user = useAuthStore(state => state.user)
  const permitted = (permission: string) => user && hasPermission(user.role, permission) ? current : ''
  const products = useSearch<Product>('/products', permitted('products:read'))
  const dishes = useSearch<Dish>('/dishes', permitted('dishes:read'))
  const batches = useSearch<Batch>('/batches', permitted('batches:read'))
  const queries = [products, dishes, batches]

  if (!term) return <p className="p-4 text-text-muted">Введите название, код или номер партии</p>
  if (!current || queries.some(q => q.isLoading)) return <p role="status" className="p-4">Поиск…</p>

  const groups = [
    { label: 'Продукты', items: products.data?.map(p => ({
      id: p.id, name: p.name, detail: p.sku + ' · ' + formatWeight(p.total_stock ?? 0, p.unit),
    })) },
    { label: 'Блюда', items: dishes.data?.map(d => ({
      id: d.id, name: d.name, detail: d.code + ' · ' + formatCurrency(d.sale_price),
    })) },
    { label: 'Партии', items: batches.data?.map(b => ({
      id: b.id, name: b.batch_number + ' · ' + (b.product?.name ?? 'Продукт №' + b.product_id),
      detail: formatWeight(b.quantity_remaining, b.product?.unit) + ' · до ' + formatDate(b.expires_at),
    })) },
  ]
  return (
    <div role="status" className="text-sm">
      {queries.some(q => q.isError)
        ? <p className="p-4 text-error">Не удалось загрузить часть результатов</p>
        : !groups.some(g => g.items?.length) && <p className="p-4">Ничего не найдено</p>}
      {groups.map(group => group.items?.length ? (
        <section key={group.label}>
          <h3 className="search-group">{group.label}</h3>
          <ul>
            {group.items.map(item => (
              <li key={item.id} className="border-b border-border-light px-4 py-2">
                <p className="font-medium">{item.name}</p>
                <p className="text-xs text-text-muted">{item.detail}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null)}
    </div>
  )
}
