import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../api/client'
import { Card, CardHeader, CardTitle, CardBody, StatValue, StatLabel, StatTrend } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Table, Thead, Tbody, Tr, Th, Td } from '../../components/ui/Table'
import { Button } from '../../components/ui/Button'
import { formatCurrency, formatNumber, formatWeight } from '../../utils/format'
import { formatExpiryBadge } from '../../utils/date'
import { Package, AlertTriangle, Utensils, TrendingUp, ChevronRight, Search } from 'lucide-react'
import { clsx } from 'clsx'

interface RecentMovement {
  id: number
  batch_id: number
  movement_type: string
  quantity: number
  created_at: string
  batch: {
    batch_number: string
    product: { name: string; sku: string }
  }
  user?: { full_name: string }
}

export function DashboardPage() {
  const [dashboardSearch, setDashboardSearch] = useState('')
  const { data: stats } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      // In real app, this would be a single endpoint
      // For now, we'll combine multiple queries
      return {
        total_products: 0,
        total_batches: 0,
        low_stock_count: 0,
        expiring_soon_count: 0,
        expiring_today_count: 0,
        stop_list_count: 0,
        total_stock_value: 0,
        dishes_available: 0,
        dishes_unavailable: 0,
      }
    },
  })

  const { data: movements } = useQuery({
    queryKey: ['recent-movements'],
    queryFn: () => api.get<{ items: RecentMovement[] }>('/stock/movements', { params: { limit: 10 } }).then(r => r.data.items),
  })

  const { data: expiring } = useQuery({
    queryKey: ['expiring-batches'],
    queryFn: () => api.get('/recommendations/expiring', { params: { days: 3 } }).then(r => r.data),
  })

  const statCards = [
    {
      label: 'Продуктов',
      value: stats?.total_products || 0,
      icon: Package,
      trend: { label: '+5 за неделю', positive: true },
    },
    {
      label: 'Активных партий',
      value: stats?.total_batches || 0,
      icon: Package,
      trend: { label: '+12 за неделю', positive: true },
    },
    {
      label: 'Низкий остаток',
      value: stats?.low_stock_count || 0,
      icon: AlertTriangle,
      variant: 'warning',
      trend: { label: 'Требует внимания', positive: false },
    },
    {
      label: 'Истекает скоро',
      value: (stats?.expiring_soon_count || 0) + (stats?.expiring_today_count || 0),
      icon: AlertTriangle,
      variant: 'error',
      trend: { label: `${stats?.expiring_today_count || 0} сегодня`, positive: false },
    },
    {
      label: 'В стоп-листе',
      value: stats?.stop_list_count || 0,
      icon: Utensils,
      variant: 'error',
      trend: { label: 'Недоступно для заказа', positive: false },
    },
    {
      label: 'Стоимость остатков',
      value: formatCurrency(stats?.total_stock_value || 0),
      icon: TrendingUp,
      trend: { label: '+2.3% к вчера', positive: true },
    },
  ]

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex-1">
          <h1 className="page-title">Дашборд</h1>
          <p className="page-subtitle">Обзор состояния склада и кухни</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center w-full border-b-2 border-border focus-within:border-primary transition-colors hidden sm:block w-64">
            <input
              type="search"
              placeholder="Поиск на дашборде..."
              value={dashboardSearch}
              onChange={(e) => setDashboardSearch(e.target.value)}
              className="input flex-1 pr-4 py-2 text-sm w-full"
              aria-label="Поиск на дашборде"
            />
            <button type="submit" className="text-text-muted hover:text-primary p-2">
              <Search strokeWidth={2} />
            </button>
          </div>
          <Button variant="accent" leftIcon={<ChevronRight className="w-4 h-4" />}>
            Обновить
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-3 grid-6">
        {statCards.map((stat, index) => (
          <Card key={index} variant="stat">
            <div className="flex items-start justify-between">
              <div>
                <StatLabel>{stat.label}</StatLabel>
                <StatValue className={clsx(stat.variant === 'error' && 'text-error', stat.variant === 'warning' && 'text-warning')}>
                  {stat.value}
                </StatValue>
                <StatTrend positive={stat.trend.positive}>{stat.trend.label}</StatTrend>
              </div>
              <div className="w-12 h-12 bg-bg-tertiary flex items-center justify-center">
                <stat.icon className="w-6 h-6 text-text-secondary" strokeWidth={2.5} />
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-2">
        {/* Expiring Soon */}
        <Card>
          <CardHeader>
            <CardTitle>Истекают сроки годности</CardTitle>
            <Badge variant="error" className="ml-2">
              {(expiring?.filter((e: any) => e.days_until_expiry <= 1).length || 0)} сегодня
            </Badge>
          </CardHeader>
          <CardBody>
            {expiring && expiring.length > 0 ? (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {expiring.slice(0, 10).map((batch: any) => {
                  const { label, variant } = formatExpiryBadge(batch.expires_at)
                  return (
                    <div
                      key={batch.batch_id}
                      className={clsx('flex items-center justify-between p-3 border border-border-light', variant === 'expired' && 'bg-error/5', variant === 'today' && 'bg-warning/5')}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-body font-medium text-sm">{batch.product_name}</p>
                        <p className="text-xs text-text-muted">{batch.batch_number} • {formatWeight(batch.quantity_remaining, batch.unit)}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant={variant === 'expired' || variant === 'today' ? 'error' : variant === 'soon' ? 'warning' : 'outline'}>
                          {label}
                        </Badge>
                        <Button variant="ghost" size="sm">Подробнее</Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="text-text-muted text-center py-8">Нет партий с истекающими сроками</p>
            )}
          </CardBody>
        </Card>

        {/* Stop List */}
        <Card>
          <CardHeader>
            <CardTitle>Стоп-лист блюд</CardTitle>
            <Badge variant="error" className="ml-2">{stats?.stop_list_count || 0}</Badge>
          </CardHeader>
          <CardBody>
            <p className="text-text-muted text-center py-8">Загрузка стоп-листа...</p>
          </CardBody>
        </Card>
      </div>

      {/* Recent Movements */}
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
              {movements?.map((movement) => (
                <Tr key={movement.id}>
                  <Td className="font-body text-sm">{new Date(movement.created_at).toLocaleString('ru-RU')}</Td>
                  <Td>
                    <Badge variant={
                      movement.movement_type === 'in' ? 'success' :
                      movement.movement_type === 'out' ? 'primary' :
                      movement.movement_type === 'waste' ? 'error' :
                      movement.movement_type === 'inventory' ? 'warning' : 'accent'
                    }>
                      {movement.movement_type.toUpperCase()}
                    </Badge>
                  </Td>
                  <Td className="font-body text-sm font-mono">{movement.batch.batch_number}</Td>
                  <Td className="font-body text-sm">{movement.batch.product.name}</Td>
                  <Td className="font-body text-sm font-mono">
                    {movement.movement_type === 'in' ? '+' : ''}{formatNumber(movement.quantity, 3)}
                  </Td>
                  <Td className="font-body text-sm text-text-muted">{movement.user?.full_name || 'Система'}</Td>
                </Tr>
              ))}
              {(!movements || movements.length === 0) && (
                <Tr>
                  <Td colSpan={6} className="text-center text-text-muted py-8">Нет движений</Td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </CardBody>
      </Card>
    </div>
  )
}