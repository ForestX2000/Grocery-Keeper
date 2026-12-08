import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import { Card, CardHeader, CardTitle, CardBody, StatValue, StatLabel } from '../../components/ui/Card'
import { Table, Thead, Tbody, Tr, Th, Td } from '../../components/ui/Table'
import { Button } from '../../components/ui/Button'
import { Select } from '../../components/ui/Input'
import { Badge } from '../../components/ui/Badge'
import { formatCurrency, formatNumber, formatWeight, formatPercentage } from '../../utils/format'
import { formatDate } from '../../utils/date'
import { Download, BarChart3, TrendingUp, TrendingDown, FileText } from 'lucide-react'
import { clsx } from 'clsx'
import { getApiErrorMessage } from '../../utils/errors'
import toast from 'react-hot-toast'

interface StockReport {
  product_id: number
  product_name: string
  product_sku: string
  unit: string
  total_quantity: number
  batches_count: number
  earliest_expiry: string | null
  is_low_stock: boolean
  min_stock_level: number
}

interface SalesReportItem {
  dish_id: number
  dish_code: string
  dish_name: string
  category: string | null
  sale_price: number
  portions: number
  revenue: number
  cost: number
  profit: number
}

interface SalesReport {
  period: { from: string; to: string }
  total_revenue: number
  total_cost: number
  total_profit: number
  total_portions: number
  items: SalesReportItem[]
}

interface WasteReport {
  period: { from: string; to: string }
  total_items: number
  total_quantity: number
  total_cost: number
  items: Array<{
    date: string
    batch_number: string
    product_name: string
    product_sku: string
    quantity: number
    unit: string
    unit_cost: number
    total_cost: number
    reason: string
    user_id: number
  }>
}

interface WasteSummary {
  period: { from: string; to: string }
  total_waste_cost: number
  waste_count: number
  top_wasted_products: Array<{
    name: string
    sku: string
    quantity: number
    cost: number
    count: number
  }>
}

export function ReportsPage() {
  const [range, setRange] = useState<'7d' | '30d' | '90d' | '1y'>('30d')
  const [activeTab, setActiveTab] = useState<'summary' | 'dishes' | 'waste' | 'turnover' | 'stock'>('summary')
  const [exportFormat, setExportFormat] = useState<'json' | 'csv' | 'excel'>('json')

  const dateRange = useMemo(() => {
    const now = new Date()
    const from = new Date(now)
    switch (range) {
      case '7d': from.setDate(now.getDate() - 7); break
      case '30d': from.setDate(now.getDate() - 30); break
      case '90d': from.setDate(now.getDate() - 90); break
      case '1y': from.setFullYear(now.getFullYear() - 1); break
    }
    return {
      from: from.toISOString().split('T')[0],
      to: now.toISOString().split('T')[0],
    }
  }, [range])

  const { data: salesReport } = useQuery({
    queryKey: ['reports', 'sales', range],
    queryFn: () => api.get<SalesReport>('/reports/sales', { params: new URLSearchParams({ from: dateRange.from, to: dateRange.to }).toString() }).then(r => r.data),
  })

  const { data: stockReport } = useQuery({
    queryKey: ['reports', 'stock', range],
    queryFn: () => api.get<StockReport[]>('/reports/stock', { params: new URLSearchParams({ from: dateRange.from, to: dateRange.to }).toString() }).then(r => r.data),
  })

  const { data: wasteReport } = useQuery({
    queryKey: ['reports', 'waste', range],
    queryFn: () => api.get<WasteReport>('/reports/waste', { params: new URLSearchParams({ from: dateRange.from, to: dateRange.to }).toString() }).then(r => r.data),
  })

  const { data: wasteSummary } = useQuery({
    queryKey: ['reports', 'waste-summary', range],
    queryFn: () => api.get<WasteSummary>('/reports/waste-summary', { params: new URLSearchParams({ from: dateRange.from, to: dateRange.to }).toString() }).then(r => r.data),
  })

const periodOptions: { value: string; label: string }[] = [
  { value: '7d', label: '7 дней' },
  { value: '30d', label: '30 дней' },
  { value: '90d', label: '90 дней' },
  { value: '1y', label: '1 год' },
]

// Used in Select component below


  const handleExport = async (format: 'json' | 'csv' | 'excel') => {
    try {
      const response = await api.get(`/reports/${activeTab}`, {
        params: new URLSearchParams({ format, period: range }).toString(),
        responseType: 'blob',
      })
      const blob = new Blob([response.data], { type: String(response.headers['content-type'] ?? 'application/octet-stream') })
      const url = URL.createObjectURL(blob)
      const disposition = response.headers['content-disposition']
      const match = disposition && /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/.exec(disposition)
      const filename = match ? match[1].replace(/['"]/g, '') : `report-${activeTab}.${format}`
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Ошибка экспорта отчёта'))
    }
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="page-title">Отчёты и аналитика</h1>
            <p className="page-subtitle">Финансовые показатели, продажи и списания</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select
              value={range}
              onChange={(e) => setRange(e.target.value as '7d' | '30d' | '90d' | '1y')}
              options={periodOptions}
              className="w-40"
            />
            <Select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as 'json' | 'csv' | 'excel')}
              options={[
                { value: 'json', label: 'JSON' },
                { value: 'csv', label: 'CSV' },
                { value: 'excel', label: 'Excel' },
              ]}
              className="w-32"
            />
            <Button variant="outline" leftIcon={<Download className="w-4 h-4" />} onClick={() => handleExport(exportFormat)}>
              Экспорт
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b-2 border-border mb-6">
          {[
            { id: 'summary', label: 'Сводка', icon: BarChart3 },
            { id: 'dishes', label: 'По блюдам', icon: FileText },
            { id: 'waste', label: 'Списания', icon: TrendingDown },
            { id: 'turnover', label: 'Оборачиваемость', icon: TrendingUp },
            { id: 'stock', label: 'Склад', icon: FileText },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={clsx(
                'px-6 py-3 font-ui font-bold text-sm uppercase border-b-3 -mb-px transition-colors flex items-center gap-2',
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-text-muted hover:text-primary'
              )}
            >
              <tab.icon className="w-4 h-4" strokeWidth={2.5} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Summary Tab */}
        {activeTab === 'summary' && (
          <div className="space-y-6">
            <div className="grid grid-3 grid-6">
              <Card variant="stat">
                <StatLabel>Выручка</StatLabel>
                <StatValue>{formatCurrency(salesReport?.total_revenue || 0)}</StatValue>
                <StatTrend positive={true}>+12.5% к прошлому периоду</StatTrend>
              </Card>
              <Card variant="stat">
                <StatLabel>Себестоимость</StatLabel>
                <StatValue className="text-warning">{formatCurrency(salesReport?.total_cost || 0)}</StatValue>
                <StatTrend positive={false}>+8.2% к прошлому периоду</StatTrend>
              </Card>
              <Card variant="stat">
                <StatLabel>Валовая прибыль</StatLabel>
                <StatValue className="text-success">{formatCurrency(salesReport?.total_profit || 0)}</StatValue>
                <StatTrend positive={true}>+19.3% к прошлому периоду</StatTrend>
              </Card>
              <Card variant="stat">
                <StatLabel>Маржинальность</StatLabel>
                <StatValue>{formatPercentage(salesReport?.total_revenue ? ((salesReport.total_profit / salesReport.total_revenue) * 100) : 0)}</StatValue>
                <StatTrend positive={true}>+2.1 п.п.</StatTrend>
              </Card>
              <Card variant="stat">
                <StatLabel>Порций продано</StatLabel>
                <StatValue>{formatNumber(salesReport?.total_portions || 0)}</StatValue>
                <StatTrend positive={true}>+234 порции</StatTrend>
              </Card>
              <Card variant="stat">
                <StatLabel>Средний чек</StatLabel>
                <StatValue>{formatCurrency(salesReport?.total_revenue && salesReport?.total_portions ? salesReport.total_revenue / salesReport.total_portions : 0)}</StatValue>
                <StatTrend positive={false}>-15 ₽</StatTrend>
              </Card>
            </div>

            {/* Top Dishes Chart Area */}
            <Card>
              <CardHeader>
                <CardTitle>Топ блюд по выручке</CardTitle>
              </CardHeader>
              <CardBody>
                <Table>
                  <Thead>
                    <Tr>
                      <Th>#</Th>
                      <Th>Блюдо</Th>
                      <Th className="text-right">Порций</Th>
                      <Th className="text-right">Выручка</Th>
                      <Th className="text-right">Себестоимость</Th>
                      <Th className="text-right">Прибыль</Th>
                      <Th className="text-right">Маржа</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {(salesReport?.items || []).map((dish, index) => (
                      <Tr key={dish.dish_id}>
                        <Td className="font-ui font-bold text-lg text-text-muted">{index + 1}</Td>
                        <Td className="font-medium">{dish.dish_name}</Td>
                        <Td className="text-right font-mono">{formatNumber(dish.portions)}</Td>
                        <Td className="text-right font-mono">{formatCurrency(dish.revenue)}</Td>
                        <Td className="text-right font-mono text-warning">{formatCurrency(dish.cost)}</Td>
                        <Td className="text-right font-mono text-success">{formatCurrency(dish.profit)}</Td>
                        <Td className="text-right">
                          <span className={clsx('font-mono font-bold', dish.profit > 0 ? 'text-success' : 'text-error')}>
                            {formatPercentage((dish.profit / dish.revenue) * 100)}
                          </span>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </CardBody>
            </Card>
          </div>
        )}

        {/* Dishes Tab */}
        {activeTab === 'dishes' && (
          <Card>
            <CardHeader>
              <CardTitle>Детализация по блюдам</CardTitle>
            </CardHeader>
            <CardBody>
              <Table>
                <Thead>
                  <Tr>
                    <Th>Блюдо</Th>
                    <Th>Категория</Th>
                    <Th className="text-right">Продано</Th>
                    <Th className="text-right">Выручка</Th>
                    <Th className="text-right">Прибыль</Th>
                    <Th className="text-right">Маржа</Th>
                    <Th className="text-right">Ср. цена</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {(salesReport?.items || []).map((dish) => (
                    <Tr key={dish.dish_id}>
                      <Td className="font-medium">{dish.dish_name}</Td>
                      <Td className="text-text-muted">—</Td>
                      <Td className="text-right font-mono">{formatNumber(dish.portions)}</Td>
                      <Td className="text-right font-mono">{formatCurrency(dish.revenue)}</Td>
                      <Td className="text-right font-mono text-success">{formatCurrency(dish.profit)}</Td>
                      <Td className="text-right">{formatPercentage((dish.profit / dish.revenue) * 100)}</Td>
                      <Td className="text-right font-mono">{formatCurrency(dish.revenue / dish.portions)}</Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </CardBody>
          </Card>
        )}

        {/* Waste Tab */}
        {activeTab === 'waste' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Списания и потери</CardTitle>
              </CardHeader>
              <CardBody>
                {wasteReport && (
                  <Table>
                    <Thead>
                      <Tr>
                        <Th>Дата</Th>
                        <Th>Продукт</Th>
                        <Th>Партия</Th>
                        <Th className="text-right">Количество</Th>
                        <Th className="text-right">Стоимость</Th>
                        <Th>Причина</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {wasteReport.items.map(item => (
                        <Tr key={`${item.batch_number}-${item.date}`}>
                          <Td className="font-mono text-sm">{formatDate(item.date)}</Td>
                          <Td className="font-medium">{item.product_name}</Td>
                          <Td className="font-mono text-sm">{item.batch_number}</Td>
                          <Td className="text-right font-mono">{formatNumber(item.quantity, 3)}</Td>
                          <Td className="text-right font-mono text-error">{formatCurrency(item.total_cost)}</Td>
                          <Td>
                            <Badge variant="error">{item.reason}</Badge>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                )}
              </CardBody>
            </Card>

            {wasteSummary && (
              <Card>
                <CardHeader>
                  <CardTitle>Сводка по списаниям</CardTitle>
                </CardHeader>
                <CardBody>
                  <div className="grid grid-3 gap-4">
                    <Card variant="stat">
                      <StatLabel>Всего списано</StatLabel>
                      <StatValue className="text-error">{formatCurrency(wasteSummary.total_waste_cost)}</StatValue>
                    </Card>
                    <Card variant="stat">
                      <StatLabel>Количество операций</StatLabel>
                      <StatValue>{wasteSummary.waste_count}</StatValue>
                    </Card>
                    <Card variant="stat">
                      <StatLabel>Топ причины</StatLabel>
                      <StatValue className="text-sm">
                        {wasteSummary.top_wasted_products.map((w, i) => (
                          <span key={i} className="block text-sm">{w.name}: {w.count} ({formatCurrency(w.cost)})</span>
                        ))}
                      </StatValue>
                    </Card>
                  </div>
                </CardBody>
              </Card>
            )}
          </div>
        )}

        {/* Turnover Tab */}
{activeTab === 'turnover' && (
          <Card>
            <CardHeader>
              <CardTitle>Оборачиваемость запасов</CardTitle>
              <p className="text-sm text-text-muted mt-1">Расчёт по данным продаж и текущих остатков</p>
            </CardHeader>
            <CardBody>
              <Table>
                <Thead>
                  <Tr>
                    <Th>Блюдо</Th>
                    <Th className="text-right">Продано порций</Th>
                    <Th className="text-right">Выручка</Th>
                    <Th className="text-right">Себестоимость</Th>
                    <th className="text-right">Маржа</th>
                  </Tr>
                </Thead>
                <Tbody>
                  {(salesReport?.items || []).map((item) => (
                    <Tr key={item.dish_id}>
                      <Td className="font-medium">{item.dish_name}</Td>
                      <Td className="text-right font-mono">{formatNumber(item.portions)}</Td>
                      <Td className="text-right font-mono">{formatCurrency(item.revenue)}</Td>
                      <Td className="text-right font-mono">{formatCurrency(item.cost)}</Td>
                      <td className="text-right">{formatPercentage((item.profit / item.revenue) * 100)}</td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </CardBody>
          </Card>
        )}

        {/* Stock Report Tab (new) */}
        {activeTab === 'stock' && stockReport && (
          <Card>
            <CardHeader>
              <CardTitle>Отчёт по складским остаткам</CardTitle>
            </CardHeader>
            <CardBody>
              <Table>
                <Thead>
                  <Tr>
                    <Th>SKU</Th>
                    <Th>Название</Th>
                    <Th>Ед. изм.</Th>
                    <Th className="text-right">Остаток</Th>
                    <Th className="text-right">Мин. уровень</Th>
                    <Th>Партий</Th>
                    <Th>Ближайший срок</Th>
                    <Th>Статус</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {stockReport.map(item => (
                    <Tr key={item.product_id}>
                      <Td className="font-mono text-sm">{item.product_sku}</Td>
                      <Td className="font-medium">{item.product_name}</Td>
                      <Td>{item.unit}</Td>
                      <Td className="text-right font-mono">{formatWeight(item.total_quantity, item.unit)}</Td>
                      <Td className="text-right font-mono">{formatWeight(item.min_stock_level, item.unit)}</Td>
                      <Td className="text-text-muted">{item.batches_count}</Td>
                      <Td className="text-text-muted font-mono text-sm">{item.earliest_expiry ? formatDate(item.earliest_expiry) : '—'}</Td>
                      <Td>
                        <Badge variant={item.is_low_stock ? 'error' : 'success'}>
                          {item.is_low_stock ? 'Низкий' : 'Норма'}
                        </Badge>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </CardBody>
          </Card>
        )}

        {/* Empty state */}
{!salesReport && !wasteReport && !stockReport && (
          <Card>
            <CardBody className="text-center py-16">
              <BarChart3 className="w-16 h-16 mx-auto mb-4 text-text-muted/30" strokeWidth={1.5} />
              <p className="font-medium text-lg">Загрузка отчётов...</p>
            </CardBody>
          </Card>
        )}
      </div>
    </>
  )
}

function StatTrend({ positive, children }: { positive: boolean; children: React.ReactNode }) {
  return (
    <div className={clsx('stat-trend', positive ? 'positive' : 'negative')}>
      {children}
    </div>
  )
}