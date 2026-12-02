import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import { Card, CardHeader, CardTitle, CardBody, StatValue, StatLabel } from '../../components/ui/Card'
import { Table, Thead, Tbody, Tr, Th, Td } from '../../components/ui/Table'
import { Button } from '../../components/ui/Button'
import { Select } from '../../components/ui/Input'
import { formatCurrency, formatNumber, formatWeight, formatPercentage } from '../../utils/format'
import { formatDate } from '../../utils/date'
import { Download, BarChart3, TrendingUp, TrendingDown, FileText, Calendar } from 'lucide-react'
import { clsx } from 'clsx'

interface ReportData {
  summary: {
    total_revenue: number
    total_cost: number
    gross_profit: number
    profit_margin: number
    dishes_sold: number
    avg_check: number
  }
  top_dishes: Array<{
    dish_id: number
    dish_name: string
    quantity: number
    revenue: number
    cost: number
    profit: number
  }>
  waste: Array<{
    product_name: string
    batch_number: string
    quantity: number
    cost: number
    reason: string
    date: string
  }>
  stock_turnover: Array<{
    product_name: string
    avg_stock: number
    turnover_rate: number
    days_in_stock: number
  }>
}

export function ReportsPage() {
  const [dateRange, setDateRange] = useState('30d')
  const [activeTab, setActiveTab] = useState<'summary' | 'dishes' | 'waste' | 'turnover'>('summary')

  const { data: report } = useQuery({
    queryKey: ['reports', dateRange],
    queryFn: () => api.get<ReportData>('/reports', { params: { period: dateRange } }).then(r => r.data),
    // Mock data for now
    placeholderData: {
      summary: {
        total_revenue: 1_250_000,
        total_cost: 780_000,
        gross_profit: 470_000,
        profit_margin: 37.6,
        dishes_sold: 3420,
        avg_check: 365,
      },
      top_dishes: [
        { dish_id: 1, dish_name: 'Стейк рибай', quantity: 450, revenue: 180_000, cost: 108_000, profit: 72_000 },
        { dish_id: 2, dish_name: 'Паста карбонара', quantity: 380, revenue: 114_000, cost: 45_600, profit: 68_400 },
        { dish_id: 3, dish_name: 'Салат цезарь', quantity: 520, revenue: 104_000, cost: 31_200, profit: 72_800 },
        { dish_id: 4, dish_name: 'Борщ', quantity: 310, revenue: 62_000, cost: 24_800, profit: 37_200 },
        { dish_id: 5, dish_name: 'Тирамису', quantity: 280, revenue: 56_000, cost: 19_600, profit: 36_400 },
      ],
      waste: [
        { product_name: 'Молоко 3.2%', batch_number: 'MLK-2024-015', quantity: 15, cost: 1_200, reason: 'Истечение срока', date: '2024-01-15' },
        { product_name: 'Свежая зелень', batch_number: 'GRN-2024-008', quantity: 3, cost: 900, reason: 'Порча', date: '2024-01-14' },
        { product_name: 'Филе куриное', batch_number: 'CHK-2024-022', quantity: 2.5, cost: 1_800, reason: 'Брак при приемке', date: '2024-01-13' },
      ],
      stock_turnover: [
        { product_name: 'Мясо говядины', avg_stock: 50, turnover_rate: 4.2, days_in_stock: 8.5 },
        { product_name: 'Овощи свежие', avg_stock: 30, turnover_rate: 6.8, days_in_stock: 5.3 },
        { product_name: 'Молочные продукты', avg_stock: 40, turnover_rate: 5.1, days_in_stock: 7.1 },
        { product_name: 'Крупы и мука', avg_stock: 100, turnover_rate: 2.3, days_in_stock: 15.8 },
      ],
    },
  })

  const periodOptions = [
    { value: '7d', label: '7 дней' },
    { value: '30d', label: '30 дней' },
    { value: '90d', label: '90 дней' },
    { value: '1y', label: '1 год' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Отчёты и аналитика</h1>
          <p className="page-subtitle">Финансовые показатели, продажи и списания</p>
        </div>
        <div className="flex gap-2">
          <Select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            options={periodOptions}
            className="w-40"
          />
          <Button variant="outline" leftIcon={<Download className="w-4 h-4" />}>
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
      {activeTab === 'summary' && report && (
        <div className="space-y-6">
          <div className="grid grid-3 grid-6">
            <Card variant="stat">
              <StatLabel>Выручка</StatLabel>
              <StatValue>{formatCurrency(report.summary.total_revenue)}</StatLabel>
              <StatTrend positive={true}>+12.5% к прошлому периоду</StatTrend>
            </Card>
            <Card variant="stat">
              <StatLabel>Себестоимость</StatLabel>
              <StatValue className="text-warning">{formatCurrency(report.summary.total_cost)}</StatValue>
              <StatTrend positive={false}>+8.2% к прошлому периоду</StatTrend>
            </Card>
            <Card variant="stat">
              <StatLabel>Валовая прибыль</StatLabel>
              <StatValue className="text-success">{formatCurrency(report.summary.gross_profit)}</StatValue>
              <StatTrend positive={true}>+19.3% к прошлому периоду</StatTrend>
            </Card>
            <Card variant="stat">
              <StatLabel>Маржинальность</StatLabel>
              <StatValue>{formatPercentage(report.summary.profit_margin)}</StatValue>
              <StatTrend positive={true}>+2.1 п.п.</StatTrend>
            </Card>
            <Card variant="stat">
              <StatLabel>Порций продано</StatLabel>
              <StatValue>{formatNumber(report.summary.dishes_sold)}</StatValue>
              <StatTrend positive={true}>+234 порции</StatTrend>
            </Card>
            <Card variant="stat">
              <StatLabel>Средний чек</StatLabel>
              <StatValue>{formatCurrency(report.summary.avg_check)}</StatValue>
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
                  {report.top_dishes.map((dish, index) => (
                    <Tr key={dish.dish_id}>
                      <Td className="font-ui font-bold text-lg text-text-muted">{index + 1}</Td>
                      <Td className="font-medium">{dish.dish_name}</Td>
                      <Td className="text-right font-mono">{formatNumber(dish.quantity)}</Td>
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
      {activeTab === 'dishes' && report && (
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
                {report.top_dishes.map((dish, index) => (
                  <Tr key={dish.dish_id}>
                    <Td className="font-medium">{dish.dish_name}</Td>
                    <Td className="text-text-muted">—</Td>
                    <Td className="text-right font-mono">{formatNumber(dish.quantity)}</Td>
                    <Td className="text-right font-mono">{formatCurrency(dish.revenue)}</Td>
                    <Td className="text-right font-mono text-success">{formatCurrency(dish.profit)}</Td>
                    <Td className="text-right">{formatPercentage((dish.profit / dish.revenue) * 100)}</Td>
                    <Td className="text-right font-mono">{formatCurrency(dish.revenue / dish.quantity)}</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </CardBody>
        </Card>
      )}

      {/* Waste Tab */}
      {activeTab === 'waste' && report && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Списания и потери</CardTitle>
            </CardHeader>
            <CardBody>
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
                  {report.waste.map(item => (
                    <Tr key={item.batch_number}>
                      <Td className="font-mono text-sm">{formatDate(item.date)}</Td>
                      <Td className="font-medium">{item.product_name}</Td>
                      <Td className="font-mono text-sm">{item.batch_number}</Td>
                      <Td className="text-right font-mono">{formatNumber(item.quantity, 3)}</Td>
                      <Td className="text-right font-mono text-error">{formatCurrency(item.cost)}</Td>
                      <Td>
                        <Badge variant="error">{item.reason}</Badge>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Сводка по списаниям</CardTitle>
            </CardHeader>
            <CardBody>
              <div className="grid grid-3 gap-4">
                <Card variant="stat">
                  <StatLabel>Всего списано</StatLabel>
                  <StatValue className="text-error">{formatCurrency(report.waste.reduce((sum, w) => sum + w.cost, 0))}</StatValue>
                </Card>
                <Card variant="stat">
                  <StatLabel>Количество операций</StatLabel>
                  <StatValue>{report.waste.length}</StatValue>
                </Card>
                <Card variant="stat">
                  <StatLabel>Топ причина</StatLabel>
                  <StatValue className="text-sm">
                    {report.waste.reduce((acc, w) => {
                      acc[w.reason] = (acc[w.reason] || 0) + 1
                      return acc
                    }, {} as Record<string, number>)}
                  </StatValue>
                </Card>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* Turnover Tab */}
      {activeTab === 'turnover' && report && (
        <Card>
          <CardHeader>
            <CardTitle>Оборачиваемость запасов</CardTitle>
          </CardHeader>
          <CardBody>
            <Table>
              <Thead>
                <Tr>
                  <Th>Продукт</Th>
                  <Th className="text-right">Ср. остаток</Th>
                  <Th className="text-right">Оборот (раз/мес)</Th>
                  <Th className="text-right">Дней в запасе</Th>
                  <Th>Статус</Th>
                </Tr>
              </Thead>
              <Tbody>
                {report.stock_turnover.map(item => (
                  <Tr key={item.product_name}>
                    <Td className="font-medium">{item.product_name}</Td>
                    <Td className="text-right font-mono">{formatWeight(item.avg_stock)}</Td>
                    <Td className="text-right font-mono">{formatNumber(item.turnover_rate, 1)}</Td>
                    <Td className="text-right font-mono">{formatNumber(item.days_in_stock, 1)} дн.</Td>
                    <Td>
                      <Badge variant={
                        item.turnover_rate > 4 ? 'success' :
                        item.turnover_rate > 2 ? 'warning' : 'error'
                      }>
                        {item.turnover_rate > 4 ? 'Хорошая' : item.turnover_rate > 2 ? 'Средняя' : 'Низкая'}
                      </Badge>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </CardBody>
        </Card>
      )}

      {/* Empty state for unimplemented tabs */}
      {!report && (
        <Card>
          <CardBody className="text-center py-16">
            <BarChart3 className="w-16 h-16 mx-auto mb-4 text-text-muted/30" strokeWidth={1.5} />
            <p className="font-medium text-lg">Загрузка отчётов...</p>
          </CardBody>
        </Card>
      )}
    </div>
  )
}

function StatTrend({ positive, children }: { positive: boolean; children: React.ReactNode }) {
  return (
    <div className={clsx('stat-trend', positive ? 'positive' : 'negative')}>
      {children}
    </div>
  )
}