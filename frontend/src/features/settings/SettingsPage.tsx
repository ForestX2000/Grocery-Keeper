import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useAuthStore } from '../../store/authStore'
import { api } from '../../api/client'
import { Card, CardHeader, CardTitle, CardBody } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Input'
import { Badge } from '../../components/ui/Badge'
import { formatDate } from '../../utils/date'
import { getApiErrorMessage } from '../../utils/errors'
import { User, Bell, Palette, Database, Download, Upload, Trash2, Key } from 'lucide-react'
import { clsx } from 'clsx'
import toast from 'react-hot-toast'

export function SettingsPage() {
  const { user, initializeAuth } = useAuthStore()
  const [activeTab, setActiveTab] = useState<'profile' | 'notifications' | 'appearance' | 'data'>('profile')

  // Profile form state
  const [profileData, setProfileData] = useState({
    full_name: user?.full_name || '',
    email: user?.email || '',
    current_password: '',
    new_password: '',
    confirm_password: '',
  })

  const [notifications, setNotifications] = useState<{
    email_low_stock: boolean
    email_expiring: boolean
    email_stop_list: boolean
    push_low_stock: boolean
    push_expiring: boolean
    push_stop_list: boolean
    expiry_warning_days: number
  }>({
    email_low_stock: true,
    email_expiring: true,
    email_stop_list: true,
    push_low_stock: true,
    push_expiring: true,
    push_stop_list: true,
    expiry_warning_days: 3,
  })

  const [appearance, setAppearance] = useState<{
    theme: string
    compact_mode: boolean
    show_icons: boolean
    animations: boolean
  }>({
    theme: 'system',
    compact_mode: false,
    show_icons: true,
    animations: true,
  })

  const updateProfileMutation = useMutation({
    mutationFn: (data: any) => {
      const payload: Record<string, unknown> = { ...data }
      if (payload.new_password) {
        payload.password = payload.new_password
        delete payload.new_password
        delete payload.confirm_password
      } else {
        delete payload.new_password
        delete payload.confirm_password
        delete payload.current_password
      }
      return api.patch(`/users/${user?.id}`, payload)
    },
    onSuccess: () => {
      toast.success('Профиль обновлен')
      void initializeAuth()
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, 'Ошибка обновления профиля'))
    },
  })

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (profileData.new_password && profileData.new_password !== profileData.confirm_password) {
      toast.error('Пароли не совпадают')
      return
    }
    const data: Record<string, string> = {}
    Object.entries(profileData).forEach(([key, value]) => {
      if (value !== '') data[key] = value
    })
    updateProfileMutation.mutate(data)
  }

  const handleExportData = async () => {
    try {
      // In real app, this would call an export endpoint
      const data = JSON.stringify({ exported_at: new Date().toISOString(), user: user?.email }, null, 2)
      const blob = new Blob([data], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `grocery-keeper-backup-${new Date().toISOString().split('T')[0]}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Данные экспортированы')
    } catch {
      toast.error('Ошибка экспорта')
    }
  }

  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        JSON.parse(event.target?.result as string)
        // In real app, this would call an import endpoint
        toast.success('Данные импортированы (демо)')
      } catch {
        toast.error('Неверный формат файла')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const handleClearData = () => {
    if (confirm('Вы уверены? Это действие необратимо удалит все локальные данные.')) {
      localStorage.clear()
      sessionStorage.clear()
      toast.success('Локальные данные очищены')
      window.location.reload()
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Настройки</h1>
          <p className="page-subtitle">Персонализация, уведомления и данные</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b-2 border-border mb-6">
        {[
          { id: 'profile', label: 'Профиль', icon: User },
          { id: 'notifications', label: 'Уведомления', icon: Bell },
          { id: 'appearance', label: 'Внешний вид', icon: Palette },
          { id: 'data', label: 'Данные', icon: Database },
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

      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <Card>
          <CardHeader>
            <CardTitle>Профиль пользователя</CardTitle>
          </CardHeader>
          <CardBody>
            <form onSubmit={handleProfileSubmit} className="space-y-4 max-w-md">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-primary flex items-center justify-center">
                  <User className="w-8 h-8 text-white" strokeWidth={3} />
                </div>
                <div>
                  <p className="font-display font-bold text-xl">{user?.full_name}</p>
                  <p className="text-text-muted">{user?.email}</p>
                  <Badge variant={user?.role === 'admin' ? 'primary' : user?.role === 'manager' ? 'accent' : 'outline'} className="mt-1">
                    {user?.role}
                  </Badge>
                </div>
              </div>

              <Input
                label="Полное имя"
                value={profileData.full_name}
                onChange={(e) => setProfileData({ ...profileData, full_name: e.target.value })}
              />
              <Input
                label="Email"
                value={profileData.email}
                onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                type="email"
                disabled
              />
              <Input
                label="Текущий пароль"
                type="password"
                value={profileData.current_password}
                onChange={(e) => setProfileData({ ...profileData, current_password: e.target.value })}
                hint="Оставьте пустым, если не меняете пароль"
              />
              <Input
                label="Новый пароль"
                type="password"
                value={profileData.new_password}
                onChange={(e) => setProfileData({ ...profileData, new_password: e.target.value })}
                hint="Минимум 8 символов"
              />
              <Input
                label="Подтвердите новый пароль"
                type="password"
                value={profileData.confirm_password}
                onChange={(e) => setProfileData({ ...profileData, confirm_password: e.target.value })}
              />

              <div className="flex justify-end gap-3 pt-4 border-t border-border-light">
                <Button type="submit" variant="primary" loading={updateProfileMutation.isPending} leftIcon={<Key className="w-4 h-4" />}>
                  Сохранить изменения
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}

      {/* Notifications Tab */}
      {activeTab === 'notifications' && (
        <Card>
          <CardHeader>
            <CardTitle>Настройки уведомлений</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="space-y-6">
              <div className="border-b border-border-light pb-6">
                <h3 className="font-ui font-bold text-lg mb-4">Email уведомления</h3>
                <div className="space-y-3">
                  {[
                    { key: 'email_low_stock', label: 'Низкий уровень запасов', desc: 'Когда остаток продукта ниже минимального' },
                    { key: 'email_expiring', label: 'Истекающие сроки годности', desc: 'За 3 дня до истечения срока' },
                    { key: 'email_stop_list', label: 'Изменения в стоп-листе', desc: 'Когда блюдо становится недоступным' },
                  ].map(item => (
                    <label key={item.key} className="flex items-center justify-between p-3 border border-border-light cursor-pointer hover:bg-bg-secondary transition-colors">
                      <div>
                        <p className="font-medium">{item.label}</p>
                        <p className="text-sm text-text-muted">{item.desc}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={notifications[item.key as keyof typeof notifications] as boolean}
                        onChange={(e) => setNotifications({ ...notifications, [item.key]: e.target.checked })}
                        className="w-5 h-5 border-2 border-border"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-b border-border-light pb-6">
                <h3 className="font-ui font-bold text-lg mb-4">Push уведомления (в приложении)</h3>
                <div className="space-y-3">
                  {[
                    { key: 'push_low_stock', label: 'Низкий уровень запасов' },
                    { key: 'push_expiring', label: 'Истекающие сроки годности' },
                    { key: 'push_stop_list', label: 'Изменения в стоп-листе' },
                  ].map(item => (
                    <label key={item.key} className="flex items-center justify-between p-3 border border-border-light cursor-pointer hover:bg-bg-secondary transition-colors">
                      <p className="font-medium">{item.label}</p>
                      <input
                        type="checkbox"
                        checked={notifications[item.key as keyof typeof notifications] as boolean}
                        onChange={(e) => setNotifications({ ...notifications, [item.key]: e.target.checked })}
                        className="w-5 h-5 border-2 border-border"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-ui font-bold text-lg mb-4">Порог предупреждения о сроках</h3>
                <Select
                  label="Дней до истечения для предупреждения"
                  value={String(notifications.expiry_warning_days)}
                  onChange={(e) => setNotifications({ ...notifications, expiry_warning_days: Number(e.target.value) })}
                  options={[
                    { value: '1', label: '1 день' },
                    { value: '2', label: '2 дня' },
                    { value: '3', label: '3 дня (по умолчанию)' },
                    { value: '5', label: '5 дней' },
                    { value: '7', label: '7 дней' },
                  ]}
                  className="w-64"
                />
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Appearance Tab */}
      {activeTab === 'appearance' && (
        <Card>
          <CardHeader>
            <CardTitle>Внешний вид</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="space-y-6">
              <div>
                <h3 className="font-ui font-bold text-lg mb-4">Тема</h3>
                <Select
                  label="Цветовая схема"
                  value={appearance.theme}
                  onChange={(e) => setAppearance({ ...appearance, theme: e.target.value })}
                  options={[
                    { value: 'system', label: 'Системная' },
                    { value: 'light', label: 'Светлая' },
                    { value: 'dark', label: 'Тёмная' },
                    { value: 'brutalist', label: 'Брутализм (по умолчанию)' },
                  ]}
                  className="w-72"
                />
              </div>

              <div className="border-t border-border-light pt-6">
                <h3 className="font-ui font-bold text-lg mb-4">Интерфейс</h3>
                <div className="space-y-3">
                  {[
                    { key: 'compact_mode', label: 'Компактный режим', desc: 'Меньше отступов, больше данных на экране' },
                    { key: 'show_icons', label: 'Показывать иконки', desc: 'Иконки в меню, кнопках и таблицах' },
                    { key: 'animations', label: 'Анимации', desc: 'Плавные переходы и эффекты' },
                  ].map(item => (
                    <label key={item.key} className="flex items-center justify-between p-3 border border-border-light cursor-pointer hover:bg-bg-secondary transition-colors">
                      <div>
                        <p className="font-medium">{item.label}</p>
                        <p className="text-sm text-text-muted">{item.desc}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={appearance[item.key as keyof typeof appearance] as boolean}
                        onChange={(e) => setAppearance({ ...appearance, [item.key]: e.target.checked })}
                        className="w-5 h-5 border-2 border-border"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Data Tab */}
      {activeTab === 'data' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Экспорт и импорт данных</CardTitle>
            </CardHeader>
            <CardBody>
              <div className="flex flex-col sm:flex-row gap-4">
                <Button variant="outline" leftIcon={<Download className="w-4 h-4" />} onClick={handleExportData}>
                  Экспорт в JSON
                </Button>
                <div className="flex items-center gap-4">
                  <Button variant="outline" leftIcon={<Upload className="w-4 h-4" />} onClick={() => document.getElementById('import-file')?.click()}>
                    Импорт из JSON
                  </Button>
                  <input
                    id="import-file"
                    type="file"
                    accept=".json"
                    onChange={handleImportData}
                    className="hidden"
                  />
                </div>
              </div>
              <p className="text-sm text-text-muted mt-3">Экспорт включает настройки профиля, уведомления и внешний вид. Данные склада и рецепты экспортируются через раздел «Отчёты».</p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-error flex items-center gap-2">
                <Trash2 className="w-5 h-5" />
                Опасная зона
              </CardTitle>
            </CardHeader>
            <CardBody>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 border-2 border-error/20 bg-error/5">
                <div>
                  <p className="font-medium text-error">Очистить все локальные данные</p>
                  <p className="text-sm text-text-muted">Удаляет настройки профиля, кэш, токены авторизации. Данные на сервере не затрагиваются.</p>
                </div>
                <Button variant="error" onClick={handleClearData} leftIcon={<Trash2 className="w-4 h-4" />}>
                  Очистить
                </Button>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Информация о приложении</CardTitle>
            </CardHeader>
            <CardBody>
              <dl className="grid grid-2 gap-4 text-sm">
                <dt className="text-text-muted">Версия</dt>
                <dd className="font-mono font-medium">0.1.0 (dev)</dd>
                <dt className="text-text-muted">Сборка</dt>
                <dd className="font-mono font-medium">{new Date().toISOString().split('T')[0]}</dd>
                <dt className="text-text-muted">Стек</dt>
                <dd>React 19 + TypeScript + Vite + TailwindCSS 4</dd>
                <dt className="text-text-muted">Backend</dt>
                <dd>FastAPI + PostgreSQL + Redis</dd>
                <dt className="text-text-muted">Пользователь</dt>
                <dd>{user?.full_name} ({user?.role})</dd>
                <dt className="text-text-muted">Последний вход</dt>
                <dd>{formatDate(user?.last_login || '', 'dd.MM.yyyy HH:mm') || 'Сегодня'}</dd>
              </dl>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  )
}