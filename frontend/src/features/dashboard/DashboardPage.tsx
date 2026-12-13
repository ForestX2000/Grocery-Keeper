import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Clock, Package, RefreshCw, Boxes, Utensils, Wallet } from 'lucide-react'
import { api } from '../../api/client'
import { Card, CardHeader, CardTitle, CardBody, StatValue, StatLabel } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Table, Thead, Tbody, Tr, Th, Td } from '../../components/ui/Table'
import { Button } from '../../components/ui/Button'
import { SearchInput } from '../../components/search/SearchInput'
import { useInventoryAlerts } from '../../hooks/useInventoryAlerts'
import type { StockLevel, StockMovement, MovementType } from '../../types'
import { formatCurrency, formatNumber, formatWeight } from '../../utils/format'
import { formatDate, formatDateTime, formatExpiryBadge } from '../../utils/date'

const movementLabels: Record<MovementType, string> = {
  in: 'Приёмка', out: 'Расход', waste: 'Списание', inventory: 'Инвентаризация', return: 'Возврат',
}

export function DashboardPage() {
  const [search, setSearch] = useState('')
  const { expiring, stopList } = useInventoryAlerts()
  const stock = useQuery({
    queryKey: ['stock-levels'],
    queryFn: ({ signal }) => api.get<StockLevel[]>('/stock/levels', { signal }).then(r => r.data),
  })
  const movements = useQuery({
    queryKey: ['recent-movements'],
    queryFn: ({ signal }) => api.get<StockMovement[]>('/stock/movements', { params: { limit: 10 }, signal }).then(r => r.data),
  })
  const queries = [stock, expiring, stopList, movements]
  const term = search.trim().toLocaleLowerCase('ru')
  const matches = (...fields: (string | null | undefined)[]) =>
    !term || fields.some(field => field?.toLocaleLowerCase('ru').includes(term))

  const batches = expiring.data?.filter(item => matches(item.product_name, item.product_sku, item.batch_number, item.supplier))
  const stopped = stopList.data?.filter(item => matches(item.dish?.name, item.dish?.code, item.reason))
  const recent = movements.data?.filter(item => matches(
    item.batch?.batch_number, item.batch?.product?.name, item.batch?.product?.sku,
    movementLabels[item.movement_type], item.user?.full_name ?? 'Система',
  ))
  const low = stock.data?.filter(item => item.is_low_stock).length
  const value = stock.data?.every(item => Number.isFinite(item.total_value))
    ? stock.data.reduce((sum, item) => sum + item.total_value, 0)
    : undefined
  const stats = [
    { label: 'Продуктов', value: stock.data?.length, icon: Package },
    { label: 'Активных партий', value: stock.data?.reduce((sum, item) => sum + item.batches_count, 0), icon: Boxes },
    { label: 'Низкий остаток', value: low, icon: AlertTriangle, warning: !!low },
    { label: 'Истекает скоро', value: expiring.data?.length, icon: Clock, warning: !!expiring.data?.length },
    { label: 'В стоп-листе', value: stopList.data?.length, icon: Utensils, warning: !!stopList.data?.length },
    { label: 'Стоимость остатков', value: value == null ? undefined : formatCurrency(value), icon: Wallet, money: true },
  ]

  return (
    <div className="@container space-y-6">
      <div className="page-heading">
        <div>
          <h1 className="page-title">Дашборд</h1>
          <p className="page-subtitle">Обзор состояния склада и кухни</p>
        </div>
        <div className="dashboard-controls">
          <div className="min-w-0">
            <SearchInput
              placeholder="Поиск на дашборде..."
              value={search}
              onChange={event => setSearch(event.target.value)}
              aria-label="Поиск на дашборде"
            />
          </div>
          <Button
            variant="accent"
            aria-label="Обновить"
            leftIcon={<RefreshCw className="w-4 h-4" />}
            onClick={() => queries.forEach(query => void query.refetch())}
            disabled={queries.some(query => query.isFetching)}
          >
            Обновить
          </Button>
        </div>
      </div>
      {queries.some(query => query.isError) && (
        <p role="alert" className="text-error">Не все данные загрузились. Нажмите «Обновить», чтобы повторить.</p>
      )}

      <div className="grid grid-cols-2 @2xl:grid-cols-3 @min-[78rem]:grid-cols-6">
        {stats.map(stat => (
          <Card key={stat.label} variant="stat">
            <div className="flex items-start justify-between gap-2">
              <StatLabel>{stat.label}</StatLabel>
              <stat.icon className="shrink-0 w-5 h-5 text-text-muted" aria-hidden="true" />
            </div>
            <StatValue className={stat.money ? 'money' : stat.warning ? 'text-error' : ''}>
              {stat.value ?? '—'}
            </StatValue>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 @4xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Истекают сроки годности</CardTitle>
            <Badge variant={batches?.length ? 'warning' : 'outline'}>{batches?.length ?? '—'}</Badge>
          </CardHeader>
          <CardBody>
            {batches?.length ? (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {batches.map(batch => {
                  const { label, variant } = formatExpiryBadge(batch.expires_at)
                  return (
                    <details key={batch.batch_id} className="border border-border-light p-3 text-sm">
                      <summary className="cursor-pointer">
                        <span className="font-bold">{batch.product_name}</span>
                        <span className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <span>{batch.batch_number} · {formatWeight(batch.quantity_remaining, batch.unit)}</span>
                          <Badge variant={variant === 'soon' ? 'warning' : 'error'}>{label}</Badge>
                        </span>
                      </summary>
                      <p className="mt-3">Годен до {formatDate(batch.expires_at)} · {batch.product_sku}</p>
                      {batch.supplier && <p>Поставщик — {batch.supplier}</p>}
                    </details>
                  )
                })}
              </div>
            ) : <p className="text-text-muted">{expiring.isPending ? 'Загрузка…' : expiring.isError ? 'Данные недоступны' : term ? 'Партии не найдены' : 'Нет партий с истекающим сроком'}</p>}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Стоп-лист блюд</CardTitle>
            <Badge variant={stopped?.length ? 'error' : 'outline'}>{stopped?.length ?? '—'}</Badge>
          </CardHeader>
          <CardBody>
            {stopped?.length ? (
              <ul className="space-y-3 max-h-96 overflow-y-auto">
                {stopped.map(entry => (
                  <li key={entry.id} className="border border-border-light p-3 text-sm">
                    <p className="font-bold">{entry.dish?.name ?? 'Блюдо №' + entry.dish_id}</p>
                    <p className="mt-1 text-text-muted">{entry.reason}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-text-muted">{stopList.isPending ? 'Загрузка…' : stopList.isError ? 'Данные недоступны' : term ? 'Блюда не найдены' : 'Стоп-лист пуст'}</p>}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Последние движения склада</CardTitle>
        </CardHeader>
        <CardBody>
          <Table>
            <Thead>
              <Tr>
                <Th>Время</Th>
                <Th>Тип</Th>
                <Th>Партия</Th>
                <Th>Продукт</Th>
                <Th>Количество</Th>
                <Th>Пользователь</Th>
              </Tr>
            </Thead>
            <Tbody>
              {recent?.map(movement => (
                <Tr key={movement.id}>
                  <Td data-label="Время">{formatDateTime(movement.created_at)}</Td>
                  <Td data-label="Тип">
                    <Badge variant={movement.movement_type === 'in' ? 'success' : 'outline'}>
                      {movementLabels[movement.movement_type]}
                    </Badge>
                  </Td>
                  <Td data-label="Партия">{movement.batch?.batch_number ?? '—'}</Td>
                  <Td data-label="Продукт">{movement.batch?.product?.name ?? '—'}</Td>
                  <Td data-label="Количество">{formatNumber(movement.quantity, 3)}</Td>
                  <Td data-label="Пользователь">{movement.user?.full_name || 'Система'}</Td>
                </Tr>
              ))}
              {!recent?.length && (
                <Tr>
                  <Td colSpan={6}>{movements.isPending ? 'Загрузка…' : movements.isError ? 'Данные недоступны' : term ? 'Движения не найдены' : 'Нет движений'}</Td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </CardBody>
      </Card>
    </div>
  )
}
