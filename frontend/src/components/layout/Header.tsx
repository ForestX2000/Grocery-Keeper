import { useAuthStore } from '../../store/authStore'
import { Bell, Search, User, Menu } from 'lucide-react'
import { clsx } from 'clsx'
import { useState, useRef, useEffect } from 'react'
import { Button } from '../ui/Button'
import { formatRelativeTime } from '../../utils/date'

interface HeaderProps {
  onMenuClick: () => void
}

export function Header({ onMenuClick }: HeaderProps) {
  const { user } = useAuthStore()
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const notificationsRef = useRef<HTMLDivElement>(null)

  const notifications = [
    { id: 1, type: 'warning', message: 'Партия МОЛ-001 истекает завтра', time: '5 мин назад', read: false },
    { id: 2, type: 'error', message: 'Стоп-лист обновлен: 3 блюда недоступны', time: '15 мин назад', read: false },
    { id: 3, type: 'info', message: 'Принята поставка от ООО "Ферма"', time: '1 час назад', read: true },
  ]

  const unreadCount = notifications.filter(n => !n.read).length

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <header className="fixed top-0 left-0 right-0 z-40 bg-surface border-b-2 border-border h-16 flex items-center gap-4 px-6">
      <button
        className="lg:hidden btn btn-ghost btn-sm p-2"
        onClick={onMenuClick}
        aria-label="Открыть меню"
      >
        <Menu className="w-5 h-5" strokeWidth={3} />
      </button>

      <div className="flex-1 max-w-xl hidden md:block">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-muted" strokeWidth={2} />
          <input
            type="search"
            placeholder="Поиск продуктов, блюд, партий..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input pl-10 py-2 text-sm"
            aria-label="Поиск"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative" ref={notificationsRef}>
          <button
            className={clsx(
              'btn btn-ghost btn-sm p-2 relative',
              'hover:bg-bg-tertiary'
            )}
            onClick={() => setNotificationsOpen(!notificationsOpen)}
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
            <div className="absolute right-0 top-full mt-2 w-80 bg-surface border-2 border-border box-shadow-xl rounded-none overflow-hidden">
              <div className="p-3 border-b-2 border-border-light flex items-center justify-between">
                <h3 className="font-ui font-bold text-sm">Уведомления</h3>
                <button className="text-text-muted hover:text-primary text-xs" onClick={() => {}}>
                  Все прочитаны
                </button>
              </div>
              <div className="max-h-96 overflow-y-auto">
                {notifications.map((notification) => (
                  <button
                    key={notification.id}
                    className={clsx(
                      'w-full p-3 text-left hover:bg-bg-secondary border-b border-border-light transition-colors',
                      !notification.read && 'bg-bg-tertiary/50'
                    )}
                    onClick={() => {}}
                  >
                    <div className="flex items-start gap-2">
                      <div className={clsx(
                        'w-2 h-2 mt-1.5 flex-shrink-0 rounded-full',
                        notification.type === 'error' && 'bg-error',
                        notification.type === 'warning' && 'bg-warning',
                        notification.type === 'info' && 'bg-accent',
                        notification.type === 'success' && 'bg-success'
                      )} />
                      <div className="flex-1 min-w-0">
                        <p className="font-body text-sm text-text">{notification.message}</p>
                        <p className="text-xs text-text-muted mt-1">{notification.time}</p>
                      </div>
                    </div>
                  </button>
                ))}
                {notifications.length === 0 && (
                  <div className="p-6 text-center text-text-muted text-sm">
                    Уведомлений нет
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-3 pl-4 border-l-2 border-border-light">
          <div className="w-8 h-8 bg-primary flex items-center justify-center">
            <User className="w-4 h-4 text-white" strokeWidth={3} />
          </div>
          <div className="text-right">
            <p className="font-ui font-bold text-sm truncate max-w-[150px]">{user?.full_name}</p>
            <p className="text-xs text-text-muted capitalize">{user?.role}</p>
          </div>
        </div>
      </div>
    </header>
  )
}