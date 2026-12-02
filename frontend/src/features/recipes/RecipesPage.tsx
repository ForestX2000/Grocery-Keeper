import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { Card, CardHeader, CardTitle, CardBody } from '../../components/ui/Card'
import { Table, Thead, Tbody, Tr, Th, Td } from '../../components/ui/Table'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Input'
import { Badge } from '../../components/ui/Badge'
import { Modal } from '../../components/ui/Modal'
import { formatNumber, formatWeight } from '../../utils/format'
import { Plus, Edit, Trash2, Search, ChefHat, BookOpen } from 'lucide-react'
import { clsx } from 'clsx'

interface Dish {
  id: number
  code: string
  name: string
  category: string | null
  sale_price: number
  is_active: boolean
  recipe_items: Array<{
    id: number
    product_id: number
    quantity_per_portion: number
    unit: string
    product: { name: string; sku: string; unit: string }
  }>
}

interface Product {
  id: number
  sku: string
  name: string
  unit: string
}

export function RecipesPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [showDishModal, setShowDishModal] = useState(false)
  const [editingDish, setEditingDish] = useState<Dish | null>(null)
  const [showRecipeModal, setShowRecipeModal] = useState<{ dish: Dish; editingItem?: any } | null>(null)

  const { data: dishes } = useQuery({
    queryKey: ['dishes', 'all'],
    queryFn: () => api.get<Dish[]>('/dishes', { params: { is_active: undefined } }).then(r => r.data),
  })

  const { data: products } = useQuery({
    queryKey: ['products', 'active'],
    queryFn: () => api.get<Product[]>('/products', { params: { is_active: true } }).then(r => r.data),
  })

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get('/products/categories').then(r => r.data),
  })

  const createDishMutation = useMutation({
    mutationFn: (data: any) => api.post('/dishes', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dishes'] })
      setShowDishModal(false)
    },
  })

  const updateDishMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => api.patch(`/dishes/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dishes'] })
      setEditingDish(null)
    },
  })

  const deleteDishMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/dishes/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dishes'] })
    },
  })

  const addRecipeItemMutation = useMutation({
    mutationFn: ({ dishId, data }: { dishId: number; data: any }) => api.post(`/dishes/${dishId}/recipe`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dishes'] })
      setShowRecipeModal(prev => prev ? { ...prev, editingItem: undefined } : null)
    },
  })

  const updateRecipeItemMutation = useMutation({
    mutationFn: ({ dishId, itemId, data }: { dishId: number; itemId: number; data: any }) =>
      api.patch(`/dishes/${dishId}/recipe/${itemId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dishes'] })
      setShowRecipeModal(prev => prev ? { ...prev, editingItem: undefined } : null)
    },
  })

  const deleteRecipeItemMutation = useMutation({
    mutationFn: ({ dishId, itemId }: { dishId: number; itemId: number }) =>
      api.delete(`/dishes/${dishId}/recipe/${itemId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dishes'] })
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Рецепты и блюда</h1>
          <p className="page-subtitle">Управление меню, рецептурами и нормами расхода</p>
        </div>
        <Button variant="primary" onClick={() => { setEditingDish(null); setShowDishModal(true); }} leftIcon={<Plus className="w-4 h-4" />}>
          Новое блюдо
        </Button>
      </div>

      <Card className="p-4">
        <Input
          placeholder="Поиск по названию или коду..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-md"
          leftIcon={<Search className="w-4 h-4" />}
        />
      </Card>

      {dishes?.map(dish => (
        <Card key={dish.id} className={clsx(dish.is_in_stop_list && 'border-error')}>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-primary flex items-center justify-center">
                  <ChefHat className="w-6 h-6 text-white" strokeWidth={3} />
                </div>
                <div>
                  <div className="flex items-center gap-3">
                    <CardTitle className="mb-0">{dish.name}</CardTitle>
                    <Badge variant="outline">{dish.code}</Badge>
                    {dish.category && <Badge variant="accent">{dish.category}</Badge>}
                    {dish.is_in_stop_list && <Badge variant="error">Стоп-лист</Badge>}
                    {!dish.is_active && <Badge variant="outline">Неактивно</Badge>}
                  </div>
                  <p className="text-text-muted text-sm mt-1">Цена: {formatNumber(dish.sale_price, 2)} ₽ • {dish.recipe_items.length} ингредиентов</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setShowRecipeModal({ dish })} leftIcon={<BookOpen className="w-3.5 h-3.5" />}>
                  Рецепт
                </Button>
                <Button variant="ghost" size="sm" onClick={() => { setEditingDish(dish); setShowDishModal(true); }} leftIcon={<Edit className="w-3.5 h-3.5" />}>
                  Редактировать
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardBody className="pt-0">
            {dish.recipe_items.length > 0 ? (
              <Table>
                <Thead>
                  <Tr>
                    <Th>Ингредиент</Th>
                    <Th>Норма на порцию</Th>
                    <Th>Ед. изм.</Th>
                    <Th></Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {dish.recipe_items.map(item => (
                    <Tr key={item.id}>
                      <Td className="font-medium">{item.product.name}</Td>
                      <Td className="font-mono font-medium">{formatNumber(item.quantity_per_portion, 3)}</Td>
                      <Td>{item.unit}</Td>
                      <Td>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setShowRecipeModal({ dish, editingItem: item })} title="Редактировать">
                            <Edit className="w-3.5 h-3.5" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => deleteRecipeItemMutation.mutate({ dishId: dish.id, itemId: item.id })} title="Удалить">
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            ) : (
              <p className="text-center py-8 text-text-muted">Рецепт не задан. Добавьте ингредиенты.</p>
            )}
          </CardBody>
        </Card>
      ))}

      {!dishes?.length && (
        <Card>
          <CardBody className="text-center py-16">
            <BookOpen className="w-16 h-16 mx-auto mb-4 text-text-muted/30" strokeWidth={1.5} />
            <p className="font-medium text-lg">Блюд пока нет</p>
            <p className="text-text-muted">Создайте первое блюдо и добавьте рецепт</p>
            <Button variant="primary" className="mt-4" onClick={() => { setEditingDish(null); setShowDishModal(true); }} leftIcon={<Plus className="w-4 h-4" />}>
              Создать блюдо
            </Button>
          </CardBody>
        </Card>
      )}
    </div>

    {/* Dish Modal */}
    <Modal isOpen={showDishModal || !!editingDish} onClose={() => { setShowDishModal(false); setEditingDish(null); }} title={editingDish ? 'Редактировать блюдо' : 'Новое блюдо'} size="lg">
      <DishForm
        initialData={editingDish}
        categories={categories || []}
        onSubmit={editingDish
          ? (data) => updateDishMutation.mutate({ id: editingDish.id, data })
          : (data) => createDishMutation.mutate(data)}
        onClose={() => { setShowDishModal(false); setEditingDish(null); }}
        submitting={createDishMutation.isPending || updateDishMutation.isPending}
      />
    </Modal>

    {/* Recipe Item Modal */}
    <Modal isOpen={!!showRecipeModal} onClose={() => setShowRecipeModal(null)} title={showRecipeModal?.editingItem ? 'Редактировать ингредиент' : 'Добавить ингредиент'} size="md">
      <RecipeItemForm
        dish={showRecipeModal!.dish}
        initialData={showRecipeModal?.editingItem}
        products={products || []}
        onSubmit={(data) => {
          if (showRecipeModal?.editingItem) {
            updateRecipeItemMutation.mutate({ dishId: showRecipeModal.dish.id, itemId: showRecipeModal.editingItem.id, data })
          } else {
            addRecipeItemMutation.mutate({ dishId: showRecipeModal!.dish.id, data })
          }
        }}
        onClose={() => setShowRecipeModal(null)}
        submitting={addRecipeItemMutation.isPending || updateRecipeItemMutation.isPending}
      />
    </Modal>
  )
}

function DishForm({ initialData, categories, onSubmit, onClose, submitting }: any) {
  const [formData, setFormData] = useState({
    code: initialData?.code || '',
    name: initialData?.name || '',
    description: initialData?.description || '',
    category: initialData?.category || '',
    sale_price: initialData?.sale_price || 0,
    is_active: initialData?.is_active !== false,
    prep_time_minutes: initialData?.prep_time_minutes || '',
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      ...formData,
      sale_price: Number(formData.sale_price),
      prep_time_minutes: formData.prep_time_minutes ? Number(formData.prep_time_minutes) : null,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-2 gap-4">
        <Input label="Код блюда *" value={formData.code} onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })} required />
        <Input label="Название *" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
      </div>
      <Input label="Описание" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} multiline rows={2} />
      <div className="grid grid-2 gap-4">
        <Select
          label="Категория"
          value={formData.category}
          onChange={(e) => setFormData({ ...formData, category: e.target.value })}
          options={[{ value: '', label: '—' }, ...categories.map((c: any) => ({ value: c.name, label: c.name }))]}
        />
        <Input label="Цена продажи" type="number" step="0.01" value={formData.sale_price} onChange={(e) => setFormData({ ...formData, sale_price: e.target.value })} />
      </div>
      <div className="grid grid-2 gap-4">
        <Input label="Время приготовления (мин)" type="number" value={formData.prep_time_minutes} onChange={(e) => setFormData({ ...formData, prep_time_minutes: e.target.value })} />
        <label className="flex items-center gap-2 cursor-pointer pt-6">
          <input type="checkbox" checked={formData.is_active} onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })} className="w-4 h-4 border-2 border-border" />
          <span className="font-body text-sm">Активно</span>
        </label>
      </div>
      <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
        <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>Отмена</Button>
        <Button type="submit" variant="primary" loading={submitting}>{initialData ? 'Сохранить' : 'Создать'}</Button>
      </div>
    </form>
  )
}

function RecipeItemForm({ dish, initialData, products, onSubmit, onClose, submitting }: any) {
  const usedProductIds = dish.recipe_items.filter((i: any) => i.id !== initialData?.id).map((i: any) => i.product_id)
  const availableProducts = products.filter((p: any) => !usedProductIds.includes(p.id))

  const [formData, setFormData] = useState({
    product_id: initialData?.product_id || '',
    quantity_per_portion: initialData?.quantity_per_portion || '',
    unit: initialData?.unit || '',
    notes: initialData?.notes || '',
    sort_order: initialData?.sort_order || dish.recipe_items.length,
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      ...formData,
      product_id: Number(formData.product_id),
      quantity_per_portion: Number(formData.quantity_per_portion),
      sort_order: Number(formData.sort_order),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Select
        label="Продукт *"
        value={formData.product_id}
        onChange={(e) => setFormData({ ...formData, product_id: e.target.value })}
        options={[{ value: '', label: 'Выберите продукт' }, ...availableProducts.map((p: any) => ({ value: String(p.id), label: `${p.name} (${p.sku})` }))]}
        required
      />
      <div className="grid grid-2 gap-4">
        <Input label="Количество на порцию *" type="number" step="0.001" value={formData.quantity_per_portion} onChange={(e) => setFormData({ ...formData, quantity_per_portion: e.target.value })} required />
        <Input label="Ед. изм. *" value={formData.unit} onChange={(e) => setFormData({ ...formData, unit: e.target.value })} required />
      </div>
      <Input label="Порядок" type="number" value={formData.sort_order} onChange={(e) => setFormData({ ...formData, sort_order: e.target.value })} />
      <Input label="Примечания" value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} multiline rows={2} />
      <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
        <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>Отмена</Button>
        <Button type="submit" variant="primary" loading={submitting}>{initialData ? 'Сохранить' : 'Добавить'}</Button>
      </div>
    </form>
  )
}