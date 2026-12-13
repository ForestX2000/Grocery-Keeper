import { useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, NotebookPen, Plus, Trash2 } from 'lucide-react'
import { isAxiosError } from 'axios'
import toast from 'react-hot-toast'
import { api } from '../../api/client'
import { Button } from '../../components/ui/Button'
import { Input, Select, Textarea } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import type { Dish, Product, RecipeItem } from '../../types'
import { getApiErrorMessage } from '../../utils/errors'
import { portionQuantity, quantityText, smallerUnit, unitLabel } from './quantity'
import './recipe.css'

interface EditorProps {
  dishId: number
  onClose: () => void
}

interface Row {
  key: number
  product?: Product
  amount: string
  small: boolean
  notes: string
  showNotes: boolean
  previousUnit?: string
}

type Ingredient = Pick<RecipeItem, 'product_id' | 'quantity_per_portion' | 'unit' | 'sort_order' | 'notes'>

function emptyRow(key: number): Row {
  return { key, amount: '', small: false, notes: '', showNotes: false }
}

async function loadProducts(signal: AbortSignal) {
  const products: Product[] = []
  const limit = 500
  while (true) {
    const { data } = await api.get<Product[]>('/products', {
      params: { is_active: true, skip: products.length, limit }, signal,
    })
    products.push(...data)
    if (data.length < limit) return products
  }
}

export function RecipeEditor({ dishId, onClose }: EditorProps) {
  const query = useQuery({
    queryKey: ['recipe-editor', dishId],
    queryFn: async ({ signal }) => {
      const [{ data: dish }, products] = await Promise.all([
        api.get<Dish>(`/dishes/${dishId}`, { signal }), loadProducts(signal),
      ])
      // A partial dish list response must never be treated as an empty recipe.
      if (!Array.isArray(dish.recipe_items)) throw new Error('Не удалось получить состав блюда')
      return { dish, products, items: dish.recipe_items }
    },
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
  })

  if (!query.data) return (
    <Modal isOpen onClose={onClose} title="Состав блюда">
      {query.isError ? (
        <div className="space-y-4">
          <p role="alert">Не удалось загрузить рецепт или продукты.</p>
          <Button onClick={() => query.refetch()}>Повторить</Button>
        </div>
      ) : <p role="status">Загрузка рецепта…</p>}
    </Modal>
  )
  return <RecipeForm {...query.data} onClose={onClose} />
}

interface FormProps {
  dish: Dish
  products: Product[]
  items: RecipeItem[]
  onClose: () => void
}

function RecipeForm({ dish, items, products, onClose }: FormProps) {
  const client = useQueryClient()
  const nextKey = useRef(-1)
  const [submitted, setSubmitted] = useState(false)
  const [rows, setRows] = useState<Row[]>(() => items.length ? items.map(item => {
    const product = products.find(p => p.id === item.product_id) ?? item.product
    const unitChanged = product && unitLabel(product.unit) !== unitLabel(item.unit)
    return {
      key: item.id, product, amount: quantityText(item.quantity_per_portion), small: false,
      notes: item.notes ?? '', showNotes: !!item.notes, previousUnit: unitChanged ? item.unit : undefined,
    }
  }) : products.length ? [emptyRow(0)] : [])

  const save = useMutation({
    mutationFn: (recipe: Ingredient[]) => api.patch(`/dishes/${dish.id}`, {
      recipe, expected_recipe_revision: dish.recipe_revision,
    }),
    onSuccess: (_, recipe) => {
      for (const key of ['dishes', 'recommendations', 'stop-list']) {
        void client.invalidateQueries({ queryKey: [key] })
      }
      toast.success(recipe.length ? 'Рецепт сохранён' : 'Рецепт очищен')
      onClose()
    },
  })
  const used = new Set(rows.map(row => row.product?.id))
  const available = products.filter(product => !used.has(product.id))
  const close = () => { if (!save.isPending) onClose() }

  function change(index: number, patch: Partial<Row>) {
    setRows(rows.map((row, i) => i === index ? { ...row, ...patch } : row))
  }

  function move(index: number, direction: -1 | 1) {
    const reordered = [...rows]
    const [row] = reordered.splice(index, 1)
    reordered.splice(index + direction, 0, row)
    setRows(reordered)
  }

  function add() {
    const key = nextKey.current--
    setRows([...rows, emptyRow(key)])
    requestAnimationFrame(() => document.getElementById('product-' + key)?.focus())
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (save.isPending || (!items.length && !rows.length)) return
    setSubmitted(true)
    const recipe: Ingredient[] = []
    for (const [index, row] of rows.entries()) {
      const { value } = portionQuantity(row.amount, row.small)
      if (!row.product || value === undefined || row.previousUnit) {
        const id = (row.product ? 'amount-' : 'product-') + row.key
        requestAnimationFrame(() => document.getElementById(id)?.focus())
        return
      }
      recipe.push({
        product_id: row.product.id, quantity_per_portion: value, unit: row.product.unit,
        sort_order: index, notes: row.notes.trim() || null,
      })
    }
    if (!recipe.length && !window.confirm('Удалить все ингредиенты из рецепта?')) return
    save.mutate(recipe)
  }

  return (
    <Modal
      isOpen title="Состав блюда" size="lg" onClose={close} closeOnOverlayClick={false}
      footer={
        <div className="recipe-footer">
          {save.isError && (
            <p className="error-message" role="alert">
              {isAxiosError(save.error) && (!save.error.response || save.error.response.status >= 500)
                ? 'Не удалось сохранить рецепт. Проверьте соединение и повторите попытку.'
                : getApiErrorMessage(save.error, 'Проверьте состав и повторите попытку.')}
            </p>
          )}
          <div className="recipe-buttons">
            <Button type="button" variant="outline" onClick={close} disabled={save.isPending}>Отмена</Button>
            <Button type="submit" form="recipe" loading={save.isPending} disabled={!items.length && !rows.length}
              variant={rows.length ? 'primary' : 'error'}>
              {rows.length || !items.length ? 'Сохранить рецепт' : 'Очистить рецепт'}
            </Button>
          </div>
        </div>
      }
    >
      <form id="recipe" onSubmit={submit} noValidate>
        <h3 className="font-display font-bold text-xl">{dish.name}</h3>
        <p className="mt-1 mb-4 text-sm text-text-muted">Укажите количество каждого продукта на одну порцию.</p>
        <fieldset disabled={save.isPending} className="min-w-0">
          {rows.map((row, index) => {
            const unit = row.product?.unit ?? ''
            const small = smallerUnit(unit)
            const quantity = portionQuantity(row.amount, row.small)
            const label = row.product?.name || 'Ингредиент ' + (index + 1)
            const choices = row.product ? [row.product, ...available] : available
            return (
              <div key={row.key} className="ingredient" role="group" aria-label={label}>
                <span className="ingredient-index">{index + 1}</span>
                <div className="ingredient-product">
                  <Select
                    label="Продукт" id={'product-' + row.key} required
                    value={row.product?.id ?? ''} placeholder="Выберите продукт"
                    error={submitted && !row.product ? 'Выберите продукт' : undefined}
                    options={choices.map(p => ({ value: String(p.id), label: p.name + ' (' + p.sku + ')' }))}
                    onChange={event => {
                      const product = choices.find(p => p.id === Number(event.target.value))
                      change(index, { product, small: false, previousUnit: undefined, amount: row.product ? '' : row.amount })
                    }}
                  />
                </div>
                <div className="ingredient-amount">
                  <Input
                    label="Количество" id={'amount-' + row.key} required inputMode="decimal" autoComplete="off"
                    value={row.amount} placeholder="0" onChange={event => change(index, { amount: event.target.value, previousUnit: undefined })}
                    error={row.previousUnit ? `Было в ${row.previousUnit}. Введите норму в ${unitLabel(unit)}.` : submitted ? quantity.error : undefined}
                  />
                </div>
                <div className="ingredient-unit">
                  {small ? (
                    <Select
                      label="Ед. изм." id={'unit-' + row.key} value={row.small ? 'small' : 'base'}
                      options={[{ value: 'base', label: unitLabel(unit) }, { value: 'small', label: small }]}
                      onChange={event => {
                        const small = event.target.value === 'small'
                        if (row.amount && quantity.value === undefined) {
                          setSubmitted(true)
                          document.getElementById('amount-' + row.key)?.focus()
                          return
                        }
                        const amount = quantity.value === undefined ? '' : quantityText(quantity.value, small)
                        change(index, { small, amount })
                      }}
                    />
                  ) : <Input label="Ед. изм." id={'unit-' + row.key} readOnly value={unitLabel(unit) || '—'} />}
                </div>
                <div className="ingredient-actions">
                  <button type="button" aria-label={'Примечание — ' + label} title="Примечание" aria-expanded={row.showNotes}
                    onClick={() => change(index, { showNotes: !row.showNotes })}>
                    <NotebookPen size={18} />
                  </button>
                  <button type="button" aria-label={'Выше — ' + label} title="Выше" disabled={!index} onClick={() => move(index, -1)}>
                    <ArrowUp size={18} />
                  </button>
                  <button type="button" aria-label={'Ниже — ' + label} title="Ниже" disabled={index === rows.length - 1} onClick={() => move(index, 1)}>
                    <ArrowDown size={18} />
                  </button>
                  <button type="button" aria-label={'Удалить — ' + label} title="Удалить" className="text-error"
                    onClick={() => setRows(rows.filter(r => r.key !== row.key))}>
                    <Trash2 size={18} />
                  </button>
                </div>
                {row.showNotes && (
                  <div className="ingredient-notes">
                    <Textarea label="Примечание" id={'notes-' + row.key} rows={2} value={row.notes}
                      onChange={event => change(index, { notes: event.target.value })} />
                  </div>
                )}
              </div>
            )
          })}
          {available.length ? (
            <Button className="recipe-add" variant="outline" type="button" onClick={add}
              disabled={used.has(undefined)} leftIcon={<Plus size={18} />}>
              Добавить ингредиент
            </Button>
          ) : (
            <p className="mt-4 text-text-muted" role="status">
              {products.length ? 'Все доступные продукты уже в рецепте.' : 'Нет активных продуктов. Добавьте продукты на складе.'}
            </p>
          )}
        </fieldset>
      </form>
    </Modal>
  )
}
