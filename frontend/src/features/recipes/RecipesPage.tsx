import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { Card, CardHeader, CardTitle, CardBody } from '../../components/ui/Card'
import { Table, Thead, Tbody, Tr, Th, Td } from '../../components/ui/Table'
import { Button } from '../../components/ui/Button'
import { Input, Select, Textarea } from '../../components/ui/Input'
import { SearchInput } from '../../components/search/SearchInput'
import { Badge } from '../../components/ui/Badge'
import { Modal } from '../../components/ui/Modal'
import { formatNumber } from '../../utils/format'
import { Plus, Edit, ChefHat, BookOpen } from 'lucide-react'
import { clsx } from 'clsx'
import type { Dish } from '../../types'
import { useAuthStore } from '../../store/authStore'
import { RecipeEditor } from './RecipeEditor'
import { unitLabel } from './quantity'
import { getApiErrorMessage } from '../../utils/errors'

type DishFields = Pick<Dish, 'code' | 'name' | 'description' | 'category' | 'sale_price' | 'is_active' | 'prep_time_minutes'>

const plural = new Intl.PluralRules('ru')

function ingredientCount(count: number) {
  const form = plural.select(count)
  return count + (form === 'one' ? ' ингредиент' : form === 'few' ? ' ингредиента' : ' ингредиентов')
}

export function RecipesPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [showDishModal, setShowDishModal] = useState(false)
  const [editingDish, setEditingDish] = useState<Dish | null>(null)
  const [recipeId, setRecipeId] = useState<number | null>(null)
  const canEdit = useAuthStore(({ user }) => user?.is_superuser || user?.role === 'admin' || user?.role === 'manager')

  const { data: dishes, isPending, isError } = useQuery({
    queryKey: ['dishes', 'all', search.trim()],
    queryFn: ({ signal }) => api.get<Dish[]>('/dishes', { params: { search: search.trim(), include_details: true }, signal }).then(r => r.data),
  })

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<{ name: string }[]>('/products/categories').then(r => r.data),
    enabled: showDishModal,
  })

  const saveDish = useMutation({
    mutationFn: (data: DishFields) => editingDish
      ? api.patch<Dish>(`/dishes/${editingDish.id}`, data)
      : api.post<Dish>('/dishes', data),
    onSuccess: ({ data }) => {
      void queryClient.invalidateQueries({ queryKey: ['dishes'] })
      if (!editingDish) {
        setSearch(data.code)
        setRecipeId(data.id)
      }
      setEditingDish(null)
      setShowDishModal(false)
    },
  })

  function openDish(dish: Dish | null) {
    saveDish.reset()
    setEditingDish(dish)
    setShowDishModal(true)
  }

  return (
    <>
      <div className="space-y-6">
      <div className="page-heading">
        <div>
          <h1 className="page-title">Рецепты и блюда</h1>
          <p className="page-subtitle">Управление меню, рецептурами и нормами расхода</p>
        </div>
        {canEdit && <Button variant="primary" onClick={() => openDish(null)} leftIcon={<Plus className="w-4 h-4" />}>
          Новое блюдо
        </Button>}
      </div>

      <Card className="p-4">
        <SearchInput
          placeholder="Поиск по названию или коду..."
          aria-label="Поиск по названию или коду"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-md"
        />
      </Card>

      {dishes?.map(dish => (
        <Card key={dish.id} className={clsx(dish.is_in_stop_list && 'border-error')}>
          <CardHeader>
            <div className="flex w-full flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 grow basis-80 items-start gap-3">
                <div className="hidden sm:flex w-12 h-12 shrink-0 bg-primary items-center justify-center">
                  <ChefHat className="w-6 h-6 text-white" strokeWidth={3} />
                </div>
                <div className="min-w-0">
                  <CardTitle>{dish.name}</CardTitle>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{dish.code}</Badge>
                    {dish.category && <Badge variant="accent">{dish.category}</Badge>}
                    {dish.is_in_stop_list && <Badge variant="error">Стоп-лист</Badge>}
                    {!dish.is_active && <Badge variant="outline">Неактивно</Badge>}
                  </div>
                  <p className="text-text-muted text-sm mt-1">{formatNumber(dish.sale_price, 2)} ₽ · {ingredientCount(dish.recipe_items?.length ?? 0)}</p>
                </div>
              </div>
              {canEdit && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="accent" size="sm" onClick={() => setRecipeId(dish.id)} leftIcon={<BookOpen size={16} />}>
                    {dish.recipe_items?.length ? 'Изменить рецепт' : 'Составить рецепт'}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => openDish(dish)} leftIcon={<Edit size={16} />}>
                    Изменить блюдо
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardBody className="pt-0">
            {dish.recipe_items?.length ? (
              <Table>
                <Thead>
                  <Tr>
                    <Th>Ингредиент</Th>
                    <Th>Норма на порцию</Th>
                    <Th>Примечание</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {dish.recipe_items.map(item => (
                    <Tr key={item.id}>
                      <Td data-label="Ингредиент" className="font-medium">{item.product?.name ?? 'Продукт №' + item.product_id}</Td>
                      <Td data-label="Норма на порцию" className="font-mono font-medium">
                        {formatNumber(item.quantity_per_portion, 3)} {unitLabel(item.unit)}
                      </Td>
                      <Td data-label="Примечание" className="whitespace-pre-wrap">{item.notes || '—'}</Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            ) : (
              <p className="text-center py-8 text-text-muted">Ингредиенты ещё не добавлены.</p>
            )}
          </CardBody>
        </Card>
      ))}

      {(isPending || isError || (!dishes?.length && search.trim())) ? (
        <Card role="status">
          {isPending ? 'Загрузка…' : isError ? 'Не удалось загрузить блюда' : 'Блюда не найдены'}
        </Card>
      ) : !dishes?.length && (
        <Card>
          <CardBody className="text-center py-16">
            <BookOpen className="w-16 h-16 mx-auto mb-4 text-text-muted/30" strokeWidth={1.5} />
            <p className="font-medium text-lg">Блюд пока нет</p>
            {canEdit && <p className="text-text-muted">Создайте первое блюдо и добавьте рецепт</p>}
            {canEdit && <Button variant="primary" className="mt-4" onClick={() => openDish(null)} leftIcon={<Plus className="w-4 h-4" />}>
              Создать блюдо
            </Button>}
          </CardBody>
        </Card>
      )}
    </div>

    <Modal isOpen={showDishModal} onClose={() => !saveDish.isPending && setShowDishModal(false)} title={editingDish ? 'Редактировать блюдо' : 'Новое блюдо'} size="lg">
      <DishForm
        initialData={editingDish}
        categories={categories || []}
        onSubmit={data => saveDish.mutate(data)}
        onClose={() => setShowDishModal(false)}
        submitting={saveDish.isPending}
        error={saveDish.error}
      />
    </Modal>
    {recipeId !== null && <RecipeEditor dishId={recipeId} onClose={() => setRecipeId(null)} />}
    </>
  )
}

interface DishFormProps {
  initialData: Dish | null
  categories: { name: string }[]
  onSubmit: (data: DishFields) => void
  onClose: () => void
  submitting: boolean
  error: Error | null
}

function DishForm({ initialData, categories, onSubmit, onClose, submitting, error }: DishFormProps) {
  const [formData, setFormData] = useState({
    code: initialData?.code || '',
    name: initialData?.name || '',
    description: initialData?.description || '',
    category: initialData?.category || '',
    sale_price: String(initialData?.sale_price ?? 0),
    is_active: initialData?.is_active !== false,
    prep_time_minutes: initialData?.prep_time_minutes?.toString() ?? '',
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
        <Input label="Код блюда *" pattern="[A-Z0-9_\-]+" title="Латинские буквы, цифры, дефис или подчёркивание" maxLength={50} value={formData.code} onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })} required />
        <Input label="Название *" maxLength={255} value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
      </div>
      <Textarea label="Описание" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={2} />
      <div className="grid grid-2 gap-4">
        <Select
          label="Категория"
          value={formData.category}
          onChange={(e) => setFormData({ ...formData, category: e.target.value })}
          options={[{ value: '', label: '—' }, ...categories.map((c) => ({ value: c.name, label: c.name }))]}
        />
        <Input label="Цена продажи" type="number" min="0" step="0.01" value={formData.sale_price} onChange={(e) => setFormData({ ...formData, sale_price: e.target.value })} />
      </div>
      <div className="grid grid-2 gap-4">
        <Input label="Время приготовления (мин)" min="0" type="number" value={formData.prep_time_minutes} onChange={(e) => setFormData({ ...formData, prep_time_minutes: e.target.value })} />
        <label className="flex items-center gap-2 cursor-pointer pt-6">
          <input type="checkbox" checked={formData.is_active} onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })} className="w-4 h-4 border-2 border-border" />
          <span className="font-body text-sm">Активно</span>
        </label>
      </div>
      {error && <p role="alert" className="error-message">{getApiErrorMessage(error, 'Не удалось сохранить блюдо')}</p>}
      <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
        <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>Отмена</Button>
        <Button type="submit" variant="primary" loading={submitting}>{initialData ? 'Сохранить' : 'Создать и перейти к рецепту'}</Button>
      </div>
    </form>
  )
}
