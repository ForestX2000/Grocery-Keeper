import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, Search, User } from 'lucide-react'
import { clsx } from 'clsx'
import { useAuthStore } from '../../store/authStore'
import { ROLE_SHORT_LABELS } from '../../utils/permissions'
import { SearchInput } from '../search/SearchInput'
import { MobileSearchOverlay } from '../search/MobileSearchOverlay'

type NotificationType = 'error' | 'warning' | 'info' | 'success'

interface AppNotification {
  id: number
  type: NotificationType
  message: string
  time: string
  read: boolean
}

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  { id: 1, type: 'warning', message: 'Партия МОЛ-001 истекает завтра', time: '5 мин назад', read: false },
  { id: 2, type: 'error', message: 'Стоп-лист обновлен: 3 блюда недоступны', time: '15 мин назад', read: false },
  { id: 3, type: 'info', message: 'Принята поставка от ООО "Ферма"', time: '1 час назад', read: true },
]

export function Header() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS)
  const notificationsRef = useRef<HTMLDivElement>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)
  const unreadCount = notifications.filter((notification) => !notification.read).length

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false)
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setNotificationsOpen(false)
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  const handleLogout = () => {
    logout()
    setUserMenuOpen(false)
    navigate('/login', { replace: true })
  }

  const toggleMobileSearch = () => setMobileSearchOpen((open) => !open)

  return (
    <header className="header">
      <SearchInput />
      <div className="flex items-center gap-3 header-actions">
        <button
          type="button"
          className="text-text-muted hover:text-primary p-2 md:hidden"
          onClick={toggleMobileSearch}
          aria-label="Поиск"
        >
          <Search className="w-5 h-5" strokeWidth={2} />
        </button>
        <div className="relative" ref={notificationsRef}>
          <button
            type="button"
            className="btn btn-ghost btn-sm p-2 relative hover:bg-bg-tertiary"
            onClick={() => setNotificationsOpen((open) => !open)}
            aria-label={unreadCount > 0 ? `${unreadCount} непрочитанных уведомлений` : 'Уведомления'}
            aria-expanded={notificationsOpen}
          >
            <Bell className="w-5 h-5" strokeWidth={2.5} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-error text-white text-xs font-bold flex items-center justify-center rounded-full">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-surface border-2 border-border shadow-xl rounded-none overflow-hidden z-50">
              <div className="p-3 border-b-2 border-border-light flex items-center justify-between">
                <h3 className="font-ui font-bold text-sm">Уведомления</h3>
                <button
                  type="button"
                  className="text-text-muted hover:text-primary text-xs"
                  onClick={() => setNotifications((items) => items.map((item) => ({ ...item, read: true })))}
                >
                  Все прочитаны
                </button>
              </div>
              <div className="max-h-96 overflow-y-auto">
                {notifications.map((notification) => (
                  <button
                    type="button"
                    key={notification.id}
                    className={clsx(
                      'w-full p-3 text-left hover:bg-bg-secondary border-b border-border-light transition-colors',
                      !notification.read && 'bg-bg-tertiary/50',
                    )}
                    onClick={() => setNotifications((items) => items.map((item) => (
                      item.id === notification.id ? { ...item, read: true } : item
                    )))}
                  >
                    <div className="flex items-start gap-2">
                      <div className={clsx(
                        'w-2 h-2 mt-1.5 flex-shrink-0 rounded-full',
                        notification.type === 'error' && 'bg-error',
                        notification.type === 'warning' && 'bg-warning',
                        notification.type === 'info' && 'bg-accent',
                        notification.type === 'success' && 'bg-success',
                      )} />
                      <div className="flex-1 min-w-0">
                        <p className="font-body text-sm text-text">{notification.message}</p>
                        <p className="text-xs text-text-muted mt-1">{notification.time}</p>
                      </div>
                    </div>
                  </button>
                ))}
                {notifications.length === 0 && (
                  <div className="p-6 text-center text-text-muted text-sm">Уведомлений нет</div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="relative" ref={userMenuRef}>
          <button
            type="button"
            className="btn btn-ghost btn-sm flex items-center gap-2 px-3 py-1.5 hover:bg-bg-tertiary"
            onClick={() => setUserMenuOpen((open) => !open)}
            aria-label="Меню пользователя"
            aria-expanded={userMenuOpen}
          >
            <User className="w-4 h-4" strokeWidth={2.5} />
            <span className="font-body text-sm text-text hidden md:inline">
              {user?.full_name ?? 'Пользователь'}
            </span>
            <ChevronDown className="w-4 h-4" strokeWidth={2.5} />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 bg-surface border-2 border-border shadow-xl rounded-none overflow-hidden z-50">
              <div className="p-3 border-b-2 border-border-light">
                <p className="font-ui font-bold text-sm text-text">{user?.full_name ?? 'Пользователь'}</p>
                <p className="text-xs text-text-muted mt-0.5">{user?.email ?? 'Email не загружен'}</p>
                {user && (
                  <span className="inline-block mt-1.5 px-2 py-0.5 text-xs font-bold bg-primary text-white rounded-none">
                    {ROLE_SHORT_LABELS[user.role]}
                  </span>
                )}
              </div>
              <div className="p-2">
                {user?.role === 'admin' && (
                  <>
                    <button
                      type="button"
                      className="w-full p-2 text-left text-sm text-text hover:bg-bg-secondary transition-colors"
                      onClick={() => { setUserMenuOpen(false); navigate('/settings') }}
                    >
                      Профиль
                    </button>
                    <button
                      type="button"
                      className="w-full p-2 text-left text-sm text-text hover:bg-bg-secondary transition-colors"
                      onClick={() => { setUserMenuOpen(false); navigate('/settings') }}
                    >
                      Настройки
                    </button>
                  </>
                )}
                <hr className="my-2 border-border-light" />
                <button
                  type="button"
                  className="w-full p-2 text-left text-sm text-error hover:bg-error/10 transition-colors"
                  onClick={handleLogout}
                >
                  Выход
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      {mobileSearchOpen && (
        <MobileSearchOverlay isOpen={mobileSearchOpen} onClose={toggleMobileSearch} />
      )}
    </header>
  )
}
