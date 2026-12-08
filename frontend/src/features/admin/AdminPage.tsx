import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { Card, CardBody } from '../../components/ui/Card'
import { Table, Thead, Tbody, Tr, Th, Td } from '../../components/ui/Table'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Input'
import { Badge } from '../../components/ui/Badge'
import { Modal } from '../../components/ui/Modal'
import { formatDate } from '../../utils/date'
import toast from 'react-hot-toast'
import { Plus, Edit, Trash2, Search } from 'lucide-react'

interface User {
  id: number
  email: string
  full_name: string
  role: 'admin' | 'manager' | 'storekeeper' | 'cook'
  is_active: boolean
  is_superuser: boolean
  created_at: string
  last_login: string | null
}

const ROLE_LABELS = {
  admin: 'Администратор',
  manager: 'Менеджер',
  storekeeper: 'Кладовщик',
  cook: 'Повар',
}

const ROLE_OPTIONS = [
  { value: 'admin', label: 'Администратор' },
  { value: 'manager', label: 'Менеджер' },
  { value: 'storekeeper', label: 'Кладовщик' },
  { value: 'cook', label: 'Повар' },
]

export function AdminPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [showUserModal, setShowUserModal] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)

  const { data: users } = useQuery({
    queryKey: ['users', search, roleFilter],
    queryFn: () => api.get<User[]>('/users', { params: { search, role: roleFilter } }).then(r => r.data),
  })

  const createUserMutation = useMutation({
    mutationFn: (data: any) => api.post('/users', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setShowUserModal(false)
    },
  })

  const updateUserMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => api.patch(`/users/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setEditingUser(null)
    },
  })

  const deleteUserMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Администрирование</h1>
          <p className="page-subtitle">Управление пользователями и правами доступа</p>
        </div>
        <Button variant="primary" onClick={() => { setEditingUser(null); setShowUserModal(true); }} leftIcon={<Plus className="w-4 h-4" />}>
          Новый пользователь
        </Button>
      </div>

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex items-center w-full border-b-2 border-border focus-within:border-primary transition-colors flex-1">
            <input
              type="search"
              placeholder="Поиск по email или имени..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input flex-1 pr-4 py-2 text-sm w-full"
              aria-label="Поиск по email или имени"
            />
            <button type="submit" className="text-text-muted hover:text-primary p-2">
              <Search className="w-4 h-4" />
            </button>
          </div>
          <Select
            placeholder="Роль"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={[{ value: '', label: 'Все роли' }, ...ROLE_OPTIONS]}
            className="w-48"
          />
        </div>
      </Card>

      <Card>
        <CardBody className="p-0">
          <Table>
            <Thead>
              <Tr>
                <Th>Пользователь</Th>
                <Th>Email</Th>
                <Th>Роль</Th>
                <Th>Статус</Th>
                <Th>Последний вход</Th>
                <Th>Создан</Th>
                <Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {users?.map(user => (
                <Tr key={user.id}>
                  <Td>
                    <div>
                      <p className="font-medium">{user.full_name}</p>
                      <p className="text-xs text-text-muted font-mono">ID: {user.id}</p>
                    </div>
                  </Td>
                  <Td>{user.email}</Td>
                  <Td>
                    <Badge variant={user.role === 'admin' ? 'primary' : user.role === 'manager' ? 'accent' : 'outline'}>
                      {ROLE_LABELS[user.role as keyof typeof ROLE_LABELS]}
                    </Badge>
                  </Td>
                  <Td>
                    <Badge variant={user.is_active ? 'success' : 'error'}>
                      {user.is_active ? 'Активен' : 'Заблокирован'}
                    </Badge>
                  </Td>
                  <Td className="text-text-muted font-mono text-sm">
                    {user.last_login ? formatDate(user.last_login, 'dd.MM.yyyy HH:mm') : 'Никогда'}
                  </Td>
                  <Td className="text-text-muted font-mono text-sm">{formatDate(user.created_at, 'dd.MM.yyyy')}</Td>
                  <Td>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => { setEditingUser(user); setShowUserModal(true); }} title="Редактировать">
                        <Edit className="w-3.5 h-3.5" />
                      </Button>
                      {user.id !== 1 && ( // Prevent deleting first admin
                        <Button variant="ghost" size="sm" onClick={() => deleteUserMutation.mutate(user.id)} title="Удалить">
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </Td>
                </Tr>
              ))}
              {(!users || users.length === 0) && (
                <Tr>
                  <Td colSpan={7} className="text-center text-text-muted py-8">Пользователи не найдены</Td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </CardBody>
      </Card>

      {/* User Modal */}
      <Modal isOpen={showUserModal || !!editingUser} onClose={() => { setShowUserModal(false); setEditingUser(null); }} title={editingUser ? 'Редактировать пользователя' : 'Новый пользователь'} size="md">
        <UserForm
          initialData={editingUser}
          onSubmit={editingUser
            ? (data) => updateUserMutation.mutate({ id: editingUser.id, data })
            : (data) => createUserMutation.mutate(data)}
          onClose={() => { setShowUserModal(false); setEditingUser(null); }}
          submitting={createUserMutation.isPending || updateUserMutation.isPending}
        />
      </Modal>
    </div>
  )
}

interface UserFormProps {
  initialData: User | null
  onSubmit: (data: Partial<User> & { password?: string }) => void
  onClose: () => void
  submitting: boolean
}

function UserForm({ initialData, onSubmit, onClose, submitting }: UserFormProps) {
  const [formData, setFormData] = useState({
    email: initialData?.email || '',
    full_name: initialData?.full_name || '',
    role: initialData?.role || 'storekeeper',
    is_active: initialData?.is_active !== false,
    password: '',
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!initialData && !formData.password) {
      toast.error('Пароль обязателен при создании пользователя')
      return
    }
    const data: Partial<User> & { password?: string } = { ...formData }
    if (!data.password) delete data.password
    onSubmit(data)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input label="Email *" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} type="email" required disabled={!!initialData} />
      <Input label="Полное имя *" value={formData.full_name} onChange={(e) => setFormData({ ...formData, full_name: e.target.value })} required />
      <div className="grid grid-2 gap-4">
        <Select
          label="Роль *"
          value={formData.role}
          onChange={(e) => setFormData({ ...formData, role: e.target.value as User['role'] })}
          options={ROLE_OPTIONS}
          required
        />
        <Input label="Пароль" type="password" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} hint={initialData ? 'Оставьте пустым, чтобы не менять' : 'Минимум 8 символов'} />
      </div>
      <label className="flex items-center gap-2 cursor-pointer">
        <input type="checkbox" checked={formData.is_active} onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })} className="w-4 h-4 border-2 border-border" />
        <span className="font-body text-sm">Активен</span>
      </label>
      <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
        <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>Отмена</Button>
        <Button type="submit" variant="primary" loading={submitting}>{initialData ? 'Сохранить' : 'Создать'}</Button>
      </div>
    </form>
  )
}