import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { Card, CardHeader, CardTitle, CardBody } from '../../components/ui/Card'
import { Table, Thead, Tbody, Tr, Th, Td } from '../../components/ui/Table'
import { Button } from '../../components/ui/Button'
import { Input, Textarea } from '../../components/ui/Input'
import { Select } from '../../components/ui/Input'
import { Badge } from '../../components/ui/Badge'
import { Modal, ConfirmModal } from '../../components/ui/Modal'
import { formatWeight, formatCurrency } from '../../utils/format'
import { formatExpiryBadge } from '../../utils/date'
import { Plus, Search, Edit, Archive } from 'lucide-react'

interface Product {
  id: number
  sku: string
  name: string
  unit: string
  min_stock_level: number
  category?: { name: string }
  total_stock: number
  batches_count: number
  is_low_stock: boolean
}

interface Batch {
  id: number
  batch_number: string
  quantity_received: number
  quantity_remaining: number
  unit_cost: number
  produced_at: string
  expires_at: string
  supplier: string | null
  product: { id: number; name: string; sku: string; unit: string }
  is_archived: boolean
}

export function WarehousePage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [showBatchModal, setShowBatchModal] = useState(false)
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<Batch | null>(null)

  const { data: products } = useQuery({
    queryKey: ['products', search, categoryFilter, lowStockOnly],
    queryFn: () => api.get<Product[]>('/products', { params: { search, category_id: categoryFilter, low_stock: lowStockOnly } }).then(r => r.data),
  })

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get('/products/categories').then(r => r.data),
  })

  const { data: batches } = useQuery({
    queryKey: ['batches'],
    queryFn: () => api.get<Batch[]>('/batches', { params: { limit: 1000 } }).then(r => r.data),
  })

  const createBatchMutation = useMutation({
    mutationFn: (data: any) => api.post('/batches', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['batches'] })
      queryClient.invalidateQueries({ queryKey: ['products'] })
      setShowBatchModal(false)
    },
  })

  const updateBatchMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => api.patch(`/batches/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['batches'] })
      queryClient.invalidateQueries({ queryKey: ['products'] })
      setEditingBatch(null)
    },
  })

  const archiveBatchMutation = useMutation({
    mutationFn: (id: number) => api.post(`/batches/${id}/archive`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['batches'] })
      queryClient.invalidateQueries({ queryKey: ['products'] })
    },
  })

  const handleSubmitBatch = (data: any) => {
    if (editingBatch) {
      updateBatchMutation.mutate({ id: editingBatch.id, data })
    } else {
      createBatchMutation.mutate(data)
    }
  }

  const getProductBatches = (productId: number) => {
    return batches?.filter(b => b.product.id === productId) || []
  }

  return (
    <>
      <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Склад</h1>
          <p className="page-subtitle">Управление продуктами, партиями и остатками</p>
        </div>
        <Button variant="primary" onClick={() => { setEditingBatch(null); setShowBatchModal(true); }} leftIcon={<Plus className="w-4 h-4" />}>
          Приёмка партии
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex items-center w-full border-b-2 border-border focus-within:border-primary transition-colors flex-1 max-w-md">
            <input
              type="search"
              placeholder="Поиск по названию или SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input flex-1 pr-4 py-2 text-sm w-full"
              aria-label="Поиск по названию или SKU"
            />
            <button type="submit" className="text-text-muted hover:text-primary p-2">
              <Search className="w-4 h-4" />
            </button>
          </div>
          <Select
            placeholder="Категория"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            options={[{ value: '', label: 'Все категории' }, ...(categories?.map((c: any) => ({ value: String(c.id), label: c.name })) || [])]}
            className="w-48"
          />
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
              className="w-4 h-4 border-2 border-border"
            />
            <span className="font-body text-sm">Только низкий остаток</span>
          </label>
        </div>
      </Card>

      {/* Products Table */}
      <Card>
        <CardHeader>
          <CardTitle>Продукты и остатки</CardTitle>
          <Badge variant={lowStockOnly ? 'warning' : 'outline'} className="ml-2">
            {products?.length || 0} позиций
          </Badge>
        </CardHeader>
        <CardBody>
          <Table>
            <Thead>
              <Tr>
                <Th>SKU</Th>
                <Th>Название</Th>
                <Th>Категория</Th>
                <Th>Ед. изм.</Th>
                <Th className="text-right">Остаток</Th>
                <Th className="text-right">Мин. уровень</Th>
                <Th>Статус</Th>
                <Th>Партий</Th>
                <Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {products?.map((product) => (
                <Tr key={product.id}>
                  <Td className="font-mono font-medium text-sm">{product.sku}</Td>
                  <Td className="font-medium">{product.name}</Td>
                  <Td className="text-text-muted">{product.category?.name || '—'}</Td>
                  <Td>{product.unit}</Td>
                  <Td className="text-right font-mono font-medium">
                    {formatWeight(product.total_stock, product.unit)}
                  </Td>
                  <Td className="text-right font-mono text-text-muted">
                    {formatWeight(product.min_stock_level, product.unit)}
                  </Td>
                  <Td>
                    <Badge variant={product.is_low_stock ? 'error' : 'success'}>
                      {product.is_low_stock ? 'Низкий' : 'Норма'}
                    </Badge>
                  </Td>
                  <Td className="text-text-muted">{product.batches_count}</Td>
                  <Td>
                    <Button variant="ghost" size="sm" onClick={() => { setEditingBatch(null); setShowBatchModal(true); }}>
                      <Plus className="w-4 h-4" />
                    </Button>
                  </Td>
                </Tr>
              ))}
              {(!products || products.length === 0) && (
                <Tr>
                  <Td colSpan={9} className="text-center text-text-muted py-8">Продукты не найдены</Td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </CardBody>
      </Card>

      {/* Batches Detail - Expandable */}
      {products?.map((product) => {
        const productBatches = getProductBatches(product.id)
        if (productBatches.length === 0) return null

        return (
          <Card key={product.id} className="mt-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <span className="font-mono text-sm text-text-muted">{product.sku}</span>
                {product.name}
                <Badge variant="outline" className="ml-auto">{productBatches.length} партий</Badge>
              </CardTitle>
            </CardHeader>
            <CardBody className="pt-0">
              <Table>
                <Thead>
                  <Tr>
                    <Th>Номер партии</Th>
                    <Th>Производство</Th>
                    <Th>Срок годности</Th>
                    <Th className="text-right">Получено</Th>
                    <Th className="text-right">Остаток</Th>
                    <Th className="text-right">Себестоимость</Th>
                    <Th>Поставщик</Th>
                    <Th>Статус</Th>
                    <Th></Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {productBatches
                    .sort((a, b) => new Date(a.expires_at).getTime() - new Date(b.expires_at).getTime())
                    .map((batch) => {
                      const { label, variant } = formatExpiryBadge(batch.expires_at)
                      return (
                        <Tr key={batch.id}>
                          <Td className="font-mono font-medium text-sm">{batch.batch_number}</Td>
                          <Td>{new Date(batch.produced_at).toLocaleDateString('ru-RU')}</Td>
                          <Td>
                            <Badge variant={variant === 'expired' || variant === 'today' ? 'error' : variant === 'soon' ? 'warning' : 'outline'}>
                              {new Date(batch.expires_at).toLocaleDateString('ru-RU')}
                              <span className="ml-1">{label}</span>
                            </Badge>
                          </Td>
                          <Td className="text-right font-mono">{formatWeight(batch.quantity_received, batch.product.unit)}</Td>
                          <Td className="text-right font-mono font-medium">
                            {formatWeight(batch.quantity_remaining, batch.product.unit)}
                          </Td>
                          <Td className="text-right font-mono">{formatCurrency(batch.unit_cost)}/{batch.product.unit}</Td>
                          <Td className="text-text-muted">{batch.supplier || '—'}</Td>
                          <Td>
                            <Badge variant={batch.is_archived ? 'outline' : batch.quantity_remaining <= 0 ? 'error' : 'success'}>
                              {batch.is_archived ? 'Архив' : batch.quantity_remaining <= 0 ? 'Пусто' : 'Активна'}
                            </Badge>
                          </Td>
                          <Td>
                            <div className="flex items-center gap-1">
                              <Button variant="ghost" size="sm" onClick={() => setEditingBatch(batch)} title="Редактировать">
                                <Edit className="w-3.5 h-3.5" strokeWidth={2.5} />
                              </Button>
                              {batch.quantity_remaining > 0 && !batch.is_archived && (
                                <Button variant="ghost" size="sm" onClick={() => setDeleteConfirm(batch)} title="Архивировать">
                                  <Archive className="w-3.5 h-3.5" strokeWidth={2.5} />
                                </Button>
                              )}
                            </div>
                          </Td>
                        </Tr>
                      )
                    })}
                </Tbody>
              </Table>
            </CardBody>
          </Card>
        )
      })}
    </div>

    {/* Batch Modal */}
    <Modal isOpen={showBatchModal || !!editingBatch} onClose={() => { setShowBatchModal(false); setEditingBatch(null); }} title={editingBatch ? 'Редактировать партию' : 'Новая партия'} size="lg">
      <BatchForm
        initialData={editingBatch}
        onSubmit={handleSubmitBatch}
        onClose={() => { setShowBatchModal(false); setEditingBatch(null); }}
        submitting={createBatchMutation.isPending || updateBatchMutation.isPending}
      />
    </Modal>

    {/* Archive Confirmation */}
    <ConfirmModal
      isOpen={!!deleteConfirm}
      onClose={() => setDeleteConfirm(null)}
      onConfirm={() => { archiveBatchMutation.mutate(deleteConfirm!.id); setDeleteConfirm(null); }}
      title="Архивировать партию"
      message={`Архивировать партию ${deleteConfirm?.batch_number}? Это действие необратимо.`}
      confirmText="Архивировать"
      variant="warning"
      loading={archiveBatchMutation.isPending}
    />
    </>
  )
}

function BatchForm({ initialData, onSubmit, onClose, submitting }: any) {
  const [formData, setFormData] = useState({
    product_id: initialData?.product?.id || '',
    batch_number: initialData?.batch_number || '',
    quantity_received: initialData?.quantity_received || '',
    unit_cost: initialData?.unit_cost || 0,
    produced_at: initialData?.produced_at ? initialData.produced_at.split('T')[0] : new Date().toISOString().split('T')[0],
    expires_at: initialData?.expires_at ? initialData.expires_at.split('T')[0] : '',
    supplier: initialData?.supplier || '',
    notes: initialData?.notes || '',
  })

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      ...formData,
      product_id: Number(formData.product_id),
      quantity_received: Number(formData.quantity_received),
      unit_cost: Number(formData.unit_cost),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        label="Продукт *"
        value={formData.product_id}
        onChange={(e) => handleChange('product_id', e.target.value)}
        // In real app, this would be a Select with product search
      />
      <div className="grid grid-2 gap-4">
        <Input label="Номер партии *" value={formData.batch_number} onChange={(e) => handleChange('batch_number', e.target.value)} required />
        <Input label="Количество *" type="number" step="0.001" value={formData.quantity_received} onChange={(e) => handleChange('quantity_received', e.target.value)} required />
      </div>
      <div className="grid grid-2 gap-4">
        <Input label="Себестоимость" type="number" step="0.01" value={formData.unit_cost} onChange={(e) => handleChange('unit_cost', e.target.value)} />
        <Input label="Дата производства *" type="date" value={formData.produced_at} onChange={(e) => handleChange('produced_at', e.target.value)} required />
      </div>
      <div className="grid grid-2 gap-4">
        <Input label="Срок годности *" type="date" value={formData.expires_at} onChange={(e) => handleChange('expires_at', e.target.value)} required />
        <Input label="Поставщик" value={formData.supplier} onChange={(e) => handleChange('supplier', e.target.value)} />
      </div>
      <Textarea label="Примечания" value={formData.notes} onChange={(e) => handleChange('notes', e.target.value)} rows={3} />
      <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
        <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>Отмена</Button>
        <Button type="submit" variant="primary" loading={submitting}>{initialData ? 'Сохранить' : 'Создать'}</Button>
      </div>
    </form>
  )
}