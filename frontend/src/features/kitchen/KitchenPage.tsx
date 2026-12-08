import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { Card, CardHeader, CardTitle, CardBody } from '../../components/ui/Card'
import { Table, Thead, Tbody, Tr, Th, Td } from '../../components/ui/Table'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { formatWeight, formatCurrency } from '../../utils/format'
import { AlertTriangle, ChefHat, Plus, Minus, RefreshCw } from 'lucide-react'
import { clsx } from 'clsx'

interface Dish {
  id: number
  code: string
  name: string
  category: string | null
  sale_price: number
  is_active: boolean
  available_portions: number
  is_in_stop_list: boolean
  stop_list_reason: string | null
  recipe_items: Array<{
    id: number
    product_id: number
    quantity_per_portion: number
    unit: string
    product: { name: string; sku: string; unit: string }
  }>
}

interface PriorityDish {
  dish_id: number
  dish_code: string
  dish_name: string
  category: string | null
  sale_price: number
  available_portions: number
  urgency_score: number
  expiring_ingredients: Array<{
    batch_id: number
    batch_number: string
    product_id: number
    product_name: string
    product_sku: string
    quantity_remaining: number
    unit: string
    days_until_expiry: number
  }>
}

interface RecommendationResponse {
  priority_dishes: PriorityDish[]
  expiring_today: Array<any>
  expiring_soon: Array<any>
  total_expiring_value: number
}

export function KitchenPage() {
  const queryClient = useQueryClient()
  const [preparingDish, setPreparingDish] = useState<Dish | null>(null)
  const [portions, setPortions] = useState(1)
  const [activeTab, setActiveTab] = useState<'menu' | 'stoplist' | 'recommendations'>('menu')

  const { data: dishes } = useQuery({
    queryKey: ['dishes', 'active'],
    queryFn: () => api.get<Dish[]>('/dishes', { params: { is_active: true, available_only: false } }).then(r => r.data),
  })

  const { data: recommendations } = useQuery({
    queryKey: ['recommendations'],
    queryFn: () => api.get<RecommendationResponse>('/recommendations').then(r => r.data),
  })

  const { data: stopList } = useQuery({
    queryKey: ['stop-list'],
    queryFn: () => api.get('/stop-list', { params: { active_only: true } }).then(r => r.data),
  })

  // Derived data for recommendations tab
  const priorityDishes = recommendations?.priority_dishes ?? []
  const expiringToday = recommendations?.expiring_today ?? []

  const resolveStopListMutation = useMutation({
    mutationFn: (entryIds: number[]) => api.post('/stop-list/resolve', { entry_ids: entryIds, resolved_by: 1 }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stop-list'] })
      queryClient.invalidateQueries({ queryKey: ['dishes'] })
    },
  })

  const prepareMutation = useMutation({
    mutationFn: ({ dishId, portions }: { dishId: number; portions: number }) =>
      api.post('/stock/prepare', { dish_id: dishId, portions }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dishes'] })
      queryClient.invalidateQueries({ queryKey: ['stock-levels'] })
      queryClient.invalidateQueries({ queryKey: ['stop-list'] })
      setPreparingDish(null)
    },
  })

  const recomputeStopList = useMutation({
    mutationFn: () => api.post('/stop-list/recompute'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stop-list'] })
      queryClient.invalidateQueries({ queryKey: ['dishes'] })
    },
  })

  const isPriorityDish = (dish: Dish | PriorityDish): dish is PriorityDish => {
    return 'dish_id' in dish && 'dish_code' in dish && 'dish_name' in dish;
  }

  const handlePrepare = (dish: Dish | PriorityDish) => {
    // Convert PriorityDish to Dish format for preparation
    const dishData: Dish = isPriorityDish(dish) ? {
      id: dish.dish_id,
      code: dish.dish_code,
      name: dish.dish_name,
      category: dish.category,
      sale_price: dish.sale_price,
      is_active: true,
      available_portions: dish.available_portions,
      is_in_stop_list: false,
      stop_list_reason: null,
      recipe_items: dish.expiring_ingredients?.map(ing => ({
        id: ing.batch_id,
        product_id: ing.product_id,
        quantity_per_portion: 0, // Not available in PriorityDish
        unit: ing.unit,
        product: { name: ing.product_name, sku: ing.product_sku, unit: ing.unit }
      })) ?? [],
    } : dish;

    setPreparingDish(dishData)
    setPortions(1)
  }

  const handleConfirmPrepare = () => {
    if (preparingDish) {
      prepareMutation.mutate({ dishId: preparingDish.id, portions })
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Кухня</h1>
          <p className="page-subtitle">Приготовление блюд, стоп-лист и рекомендации</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => recomputeStopList.mutate()} leftIcon={<RefreshCw className="w-4 h-4" />}>
            Обновить стоп-лист
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b-2 border-border mb-6">
        {[
          { id: 'menu', label: 'Меню', count: dishes?.filter(d => d.is_active).length },
          { id: 'stoplist', label: 'Стоп-лист', count: stopList?.length },
          { id: 'recommendations', label: 'Рекомендации', count: priorityDishes.length },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={clsx(
              'px-6 py-3 font-ui font-bold text-sm uppercase border-b-3 -mb-px transition-colors',
              activeTab === tab.id
                ? 'border-primary text-primary'
                : 'border-transparent text-text-muted hover:text-primary'
            )}
          >
            {tab.label} <span className="ml-2 px-2 py-0.5 bg-bg-tertiary text-xs">{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Menu Tab */}
      {activeTab === 'menu' && (
        <div className="grid grid-2 gap-6">
          {/* Available Dishes */}
          <Card>
            <CardHeader>
              <CardTitle>Доступные блюда</CardTitle>
            </CardHeader>
            <CardBody className="p-0">
              <Table>
                <Thead>
                  <Tr>
                    <Th>Блюдо</Th>
                    <Th>Категория</Th>
                    <Th className="text-right">Цена</Th>
                    <Th className="text-right">Порций</Th>
                    <Th></Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {dishes?.filter(d => d.is_active && !d.is_in_stop_list).map(dish => (
                    <Tr key={dish.id}>
                      <Td>
                        <div>
                          <p className="font-medium">{dish.name}</p>
                          <p className="text-xs text-text-muted font-mono">{dish.code}</p>
                        </div>
                      </Td>
                      <Td className="text-text-muted">{dish.category || '—'}</Td>
                      <Td className="text-right font-mono">{formatCurrency(dish.sale_price)}</Td>
                      <Td className="text-right">
                        <Badge variant={dish.available_portions > 10 ? 'success' : dish.available_portions > 0 ? 'warning' : 'error'}>
                          {dish.available_portions} порц.
                        </Badge>
                      </Td>
                      <Td>
                        <Button
                          variant={dish.available_portions > 0 ? 'primary' : 'outline'}
                          size="sm"
                          onClick={() => handlePrepare(dish)}
                          disabled={dish.available_portions === 0 || prepareMutation.isPending}
                          leftIcon={<ChefHat className="w-3.5 h-3.5" />}
                        >
                          Приготовить
                        </Button>
                      </Td>
                    </Tr>
                  ))}
                  {dishes?.filter(d => d.is_active && d.is_in_stop_list).map(dish => (
                    <Tr key={dish.id} className="bg-error/5">
                      <Td>
                        <div>
                          <p className="font-medium text-error">{dish.name}</p>
                          <p className="text-xs text-text-muted font-mono">{dish.code}</p>
                        </div>
                      </Td>
                      <Td className="text-text-muted">{dish.category || '—'}</Td>
                      <Td className="text-right font-mono">{formatCurrency(dish.sale_price)}</Td>
                      <Td className="text-right">
                        <Badge variant="error">В стоп-листе</Badge>
                      </Td>
                      <Td>
                        <Button variant="ghost" size="sm" disabled>
                          Недоступно
                        </Button>
                      </Td>
                    </Tr>
                  ))}
                  {(!dishes || dishes.length === 0) && (
                    <Tr>
                      <Td colSpan={5} className="text-center text-text-muted py-8">Блюда не найдены</Td>
                    </Tr>
                  )}
                </Tbody>
              </Table>
            </CardBody>
          </Card>

          {/* Dish Details / Preparation */}
          <Card>
            <CardHeader>
              <CardTitle>{preparingDish ? `Приготовление: ${preparingDish.name}` : 'Выберите блюдо'}</CardTitle>
            </CardHeader>
            <CardBody>
              {preparingDish ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-4 p-3 border border-border-light">
                    <label className="font-ui font-bold text-sm">Порций:</label>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => setPortions(p => Math.max(1, p - 1))} disabled={portions <= 1}>
                        <Minus className="w-4 h-4" />
                      </Button>
                      <input
                        type="number"
                        value={portions}
                        onChange={(e) => setPortions(Math.max(1, parseInt(e.target.value) || 1))}
                        className="input w-20 text-center font-mono font-bold"
                        min="1"
                        max={preparingDish.available_portions}
                      />
                      <Button variant="outline" size="sm" onClick={() => setPortions(p => Math.min(preparingDish.available_portions, p + 1))} disabled={portions >= preparingDish.available_portions}>
                        <Plus className="w-4 h-4" />
                      </Button>
                      <span className="text-text-muted">макс. {preparingDish.available_portions}</span>
                    </div>
                  </div>

                  <div className="p-3 bg-bg-tertiary border border-border-light">
                    <p className="font-ui font-bold text-sm mb-2">Ингредиенты (на {portions} порц.):</p>
                    <div className="space-y-1">
                      {preparingDish.recipe_items.map(item => {
                        const needed = item.quantity_per_portion * portions
                        return (
                          <div key={item.id} className="flex justify-between text-sm">
                            <span>{item.product.name}</span>
                            <span className="font-mono font-medium">{formatWeight(needed, item.unit)}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  <div className="flex gap-3 pt-4 border-t border-border-light">
                    <Button variant="outline" onClick={() => setPreparingDish(null)}>Отмена</Button>
                    <Button variant="primary" onClick={handleConfirmPrepare} loading={prepareMutation.isPending} className="flex-1">
                      {prepareMutation.isPending ? 'Приготовление...' : `Приготовить ${portions} порц.`}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-text-muted">
                  <ChefHat className="w-16 h-16 mx-auto mb-4 text-text-muted/30" strokeWidth={1.5} />
                  <p className="font-medium">Нажмите «Приготовить» у блюда</p>
                  <p className="text-sm">для списания ингредиентов со склада</p>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      )}

      {/* Stop List Tab */}
      {activeTab === 'stoplist' && (
        <Card>
          <CardHeader>
            <CardTitle>Стоп-лист</CardTitle>
            <Button variant="outline" size="sm" onClick={() => recomputeStopList.mutate()} loading={recomputeStopList.isPending} leftIcon={<RefreshCw className="w-4 h-4" />}>
              Пересчитать
            </Button>
          </CardHeader>
          <CardBody>
            {stopList && stopList.length > 0 ? (
              <Table>
                <Thead>
                  <Tr>
                    <Th>Блюдо</Th>
                    <Th>Причина</Th>
                    <Th>Отсутствует</Th>
                    <Th>Авто</Th>
                    <Th>Создано</Th>
                    <Th></Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {stopList.map((entry: any) => (
                    <Tr key={entry.id}>
                      <Td className="font-medium">{entry.dish?.name}</Td>
                      <Td className="text-error">{entry.reason}</Td>
                      <Td>{entry.missing_product?.name || '—'}</Td>
                      <Td>
                        <Badge variant={entry.auto_generated ? 'accent' : 'outline'}>
                          {entry.auto_generated ? 'Авто' : 'Ручной'}
                        </Badge>
                      </Td>
                      <Td className="text-text-muted font-mono text-sm">{new Date(entry.created_at).toLocaleString('ru-RU')}</Td>
                      <Td>
                        <Button variant="ghost" size="sm" onClick={() => resolveStopListMutation.mutate([entry.id])} loading={resolveStopListMutation.isPending}>Снять</Button>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            ) : (
              <div className="text-center py-12 text-text-muted">
                <AlertTriangle className="w-16 h-16 mx-auto mb-4 text-text-muted/30" strokeWidth={1.5} />
                <p className="font-medium">Стоп-лист пуст</p>
                <p className="text-sm">Все блюда доступны для приготовления</p>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {/* Recommendations Tab */}
      {activeTab === 'recommendations' && (
          <div className="space-y-6">
          {/* Priority Dishes */}
          <Card>
            <CardHeader>
              <CardTitle>Приоритетные к продаже</CardTitle>
              <p className="text-text-muted text-sm">Блюда с ингредиентами, истекающими в ближайшие 3 дня</p>
            </CardHeader>
            <CardBody>
              {priorityDishes.length > 0 ? (
                  <div className="space-y-3">
                    {priorityDishes.map((dish, index) => (
                    <div key={dish.dish_id} className={clsx('p-4 border border-border-light flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4', index === 0 && 'border-primary border-2')}>
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className={clsx('font-ui font-bold text-lg', index === 0 && 'text-primary')}>
                            #{index + 1}
                          </span>
                          <span className="font-display font-bold text-xl">{dish.dish_name}</span>
                          <Badge variant="accent">{dish.category}</Badge>
                          <Badge variant="outline">{dish.available_portions} порц.</Badge>
                        </div>
                        <div className="flex flex-wrap gap-2 text-sm text-text-muted">
                          {dish.expiring_ingredients.map((ing: any) => (
                            <Badge key={ing.batch_id} variant={ing.days_until_expiry <= 1 ? 'error' : 'warning'}>
                              {ing.product_name}: {ing.days_until_expiry} дн.
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-4 text-right sm:text-left">
                        <div>
                          <p className="font-display font-bold text-2xl text-primary">{formatCurrency(dish.sale_price)}</p>
                          <p className="text-xs text-text-muted">Цена порции</p>
                        </div>
                        <Button variant="primary" size="sm" onClick={() => handlePrepare(dish)}>
                          <ChefHat className="w-3.5 h-3.5 mr-1" />
                          Приготовить
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center py-8 text-text-muted">Нет приоритетных блюд</p>
              )}
            </CardBody>
          </Card>

          {/* Expiring Today */}
          {expiringToday.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-error flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5" />
                  Истекают сегодня ({expiringToday.length || 0})
                </CardTitle>
              </CardHeader>
              <CardBody>
                <div className="grid grid-2 gap-3">
                  {expiringToday.map((batch: any) => (
                    <div key={batch.batch_id} className="p-3 border-2 border-error/20 bg-error/5">
                      <p className="font-bold">{batch.product_name}</p>
                      <p className="text-sm text-text-muted font-mono">{batch.batch_number}</p>
                      <p className="text-sm font-mono">{formatWeight(batch.quantity_remaining, batch.unit)} осталось</p>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}