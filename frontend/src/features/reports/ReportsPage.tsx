import { useState } from 'react'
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

  const { data: salesReport } = useQuery({
    queryKey: ['reports', 'sales', range],
    queryFn: () => api.get<SalesReport>('/reports/sales', { params: { range } }).then(r => r.data),
  })

  const { data: stockReport } = useQuery({
    queryKey: ['reports', 'stock', range],
    queryFn: () => api.get<StockReport[]>('/reports/stock', { params: { range } }).then(r => r.data),
  })

  const { data: wasteReport } = useQuery({
    queryKey: ['reports', 'waste', range],
    queryFn: () => api.get<WasteReport>('/reports/waste', { params: { range } }).then(r => r.data),
  })

  const { data: wasteSummary } = useQuery({
    queryKey: ['reports', 'waste-summary', range],
    queryFn: () => api.get<WasteSummary>('/reports/waste-summary', { params: { range } }).then(r => r.data),
  })

  const periodOptions: { value: string; label: string }[] = [
    { value: '7d', label: '7 дней' },
    { value: '30d', label: '30 дней' },
    { value: '90d', label: '90 дней' },
    { value: '1y', label: '1 год' },
  ]


  const handleExport = async (format: 'json' | 'csv' | 'excel') => {
    try {
      const response = await api.get(`/reports/${activeTab}`, {
        params: { format, range },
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
      <div className="@container space-y-6">
        <div className="page-heading">
          <div>
            <h1 className="page-title">Отчёты и аналитика</h1>
            <p className="page-subtitle">Финансовые показатели, продажи и списания</p>
          </div>
          <div className="report-actions">
            <Select
              value={range}
              onChange={(e) => setRange(e.target.value as '7d' | '30d' | '90d' | '1y')}
              options={periodOptions}
              aria-label="Период"
            />
            <Select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as 'json' | 'csv' | 'excel')}
              options={[
                { value: 'json', label: 'JSON' },
                { value: 'csv', label: 'CSV' },
                { value: 'excel', label: 'Excel' },
              ]}
              aria-label="Формат экспорта"
            />
            <Button variant="outline" leftIcon={<Download className="w-4 h-4" />} onClick={() => handleExport(exportFormat)}>
              Экспорт
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="page-tabs">
          {[
            { id: 'summary', label: 'Сводка', icon: BarChart3 },
            { id: 'dishes', label: 'По блюдам', icon: FileText },
            { id: 'waste', label: 'Списания', icon: TrendingDown },
            { id: 'turnover', label: 'Оборачиваемость', icon: TrendingUp },
            { id: 'stock', label: 'Склад', icon: FileText },
          ].map(tab => (
            <button
              key={tab.id}
              aria-pressed={activeTab === tab.id}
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
            <div className="grid grid-cols-1 @md:grid-cols-2 @2xl:grid-cols-3 @min-[88rem]:grid-cols-6">
              <Card variant="stat">
                <StatLabel>Выручка</StatLabel>
                <StatValue className="money">{formatCurrency(salesReport?.total_revenue || 0)}</StatValue>
              </Card>
              <Card variant="stat">
                <StatLabel>Себестоимость</StatLabel>
                <StatValue className="money">{formatCurrency(salesReport?.total_cost || 0)}</StatValue>
              </Card>
              <Card variant="stat">
                <StatLabel>Валовая прибыль</StatLabel>
                <StatValue className="money text-success">{formatCurrency(salesReport?.total_profit || 0)}</StatValue>
              </Card>
              <Card variant="stat">
                <StatLabel>Маржинальность</StatLabel>
                <StatValue className="money">{formatPercentage(salesReport?.total_revenue ? ((salesReport.total_profit / salesReport.total_revenue) * 100) : 0)}</StatValue>
              </Card>
              <Card variant="stat">
                <StatLabel>Порций продано</StatLabel>
                <StatValue className="money">{formatNumber(salesReport?.total_portions || 0)}</StatValue>
              </Card>
              <Card variant="stat">
                <StatLabel>Средний чек</StatLabel>
                <StatValue className="money">{formatCurrency(salesReport?.total_revenue && salesReport?.total_portions ? salesReport.total_revenue / salesReport.total_portions : 0)}</StatValue>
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
                        <Td data-label="#" className="font-ui font-bold text-lg text-text-muted">{index + 1}</Td>
                        <Td data-label="Блюдо" className="font-medium">{dish.dish_name}</Td>
                        <Td data-label="Порций" className="text-right font-mono">{formatNumber(dish.portions)}</Td>
                        <Td data-label="Выручка" className="text-right font-mono">{formatCurrency(dish.revenue)}</Td>
                        <Td data-label="Себестоимость" className="text-right font-mono text-warning">{formatCurrency(dish.cost)}</Td>
                        <Td data-label="Прибыль" className="text-right font-mono text-success">{formatCurrency(dish.profit)}</Td>
                        <Td data-label="Маржа" className="text-right">
                          <span className={clsx('font-mono font-bold', dish.profit > 0 ? 'text-success' : 'text-error')}>
                            {formatPercentage(dish.revenue ? (dish.profit / dish.revenue) * 100 : 0)}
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
                      <Td data-label="Блюдо" className="font-medium">{dish.dish_name}</Td>
                      <Td data-label="Категория" className="text-text-muted">—</Td>
                      <Td data-label="Продано" className="text-right font-mono">{formatNumber(dish.portions)}</Td>
                      <Td data-label="Выручка" className="text-right font-mono">{formatCurrency(dish.revenue)}</Td>
                      <Td data-label="Прибыль" className="text-right font-mono text-success">{formatCurrency(dish.profit)}</Td>
                      <Td data-label="Маржа" className="text-right">{formatPercentage(dish.revenue ? (dish.profit / dish.revenue) * 100 : 0)}</Td>
                      <Td data-label="Ср. цена" className="text-right font-mono">{formatCurrency(dish.revenue / dish.portions)}</Td>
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
                          <Td data-label="Дата" className="font-mono text-sm">{formatDate(item.date)}</Td>
                          <Td data-label="Продукт" className="font-medium">{item.product_name}</Td>
                          <Td data-label="Партия" className="font-mono text-sm">{item.batch_number}</Td>
                          <Td data-label="Количество" className="text-right font-mono">{formatNumber(item.quantity, 3)}</Td>
                          <Td data-label="Стоимость" className="text-right font-mono text-error">{formatCurrency(item.total_cost)}</Td>
                          <Td data-label="Причина">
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
                      <StatValue className="money text-error">{formatCurrency(wasteSummary.total_waste_cost)}</StatValue>
                    </Card>
                    <Card variant="stat">
                      <StatLabel>Количество операций</StatLabel>
                      <StatValue className="money">{wasteSummary.waste_count}</StatValue>
                    </Card>
                    <Card variant="stat">
                      <StatLabel>Топ причины</StatLabel>
                      <StatValue className="money text-sm">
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
                    <Th className="text-right">Маржа</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {(salesReport?.items || []).map((item) => (
                    <Tr key={item.dish_id}>
                      <Td data-label="Блюдо" className="font-medium">{item.dish_name}</Td>
                      <Td data-label="Продано порций" className="text-right font-mono">{formatNumber(item.portions)}</Td>
                      <Td data-label="Выручка" className="text-right font-mono">{formatCurrency(item.revenue)}</Td>
                      <Td data-label="Себестоимость" className="text-right font-mono">{formatCurrency(item.cost)}</Td>
                      <Td data-label="Маржа" className="text-right">{formatPercentage(item.revenue ? (item.profit / item.revenue) * 100 : 0)}</Td>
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
                      <Td data-label="SKU" className="font-mono text-sm">{item.product_sku}</Td>
                      <Td data-label="Название" className="font-medium">{item.product_name}</Td>
                      <Td data-label="Ед. изм.">{item.unit}</Td>
                      <Td data-label="Остаток" className="text-right font-mono">{formatWeight(item.total_quantity, item.unit)}</Td>
                      <Td data-label="Мин. уровень" className="text-right font-mono">{formatWeight(item.min_stock_level, item.unit)}</Td>
                      <Td data-label="Партий" className="text-text-muted">{item.batches_count}</Td>
                      <Td data-label="Ближайший срок" className="text-text-muted font-mono text-sm">{item.earliest_expiry ? formatDate(item.earliest_expiry) : '—'}</Td>
                      <Td data-label="Статус">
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
