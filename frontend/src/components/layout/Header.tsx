import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, Search, User } from 'lucide-react'
import { clsx } from 'clsx'
import { useAuthStore } from '../../store/authStore'
import { useInventoryAlerts } from '../../hooks/useInventoryAlerts'
import { formatDate, formatExpiryBadge } from '../../utils/date'
import { ROLE_SHORT_LABELS } from '../../utils/permissions'
import { SearchResults } from '../search/SearchResults'
import { SearchInput } from '../search/SearchInput'
import { MobileSearchOverlay } from '../search/MobileSearchOverlay'

export function Header({ mobile }: { mobile: boolean }) {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)
  const { expiring, stopList } = useInventoryAlerts(!!user)
  const [read, setRead] = useState<Set<string>>(() => new Set())
  const notifications = [
    ...(expiring.data ?? []).map(item => ({
      id: 'batch-' + item.batch_id + '-' + item.expires_at,
      type: 'warning',
      message: item.product_name + ' · ' + item.batch_number,
      time: formatExpiryBadge(item.expires_at).label + ' · ' + formatDate(item.expires_at),
    })),
    ...(stopList.data ?? []).map(item => ({
      id: 'stop-' + item.id,
      type: 'error',
      message: 'В стоп-листе · ' + (item.dish?.name ?? 'Блюдо №' + item.dish_id),
      time: item.reason,
    })),
  ]
  const notificationsRef = useRef<HTMLDivElement>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)
  const unreadCount = notifications.filter((notification) => !read.has(notification.id)).length

  useEffect(() => {
    setSearchOpen(false)
  }, [mobile])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) setSearchOpen(false)
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false)
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setSearchOpen(false)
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

  return (
    <header className="header">
      {!mobile && (
        <div className="header-search" ref={searchRef} onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false)
        }}>
          <SearchInput
            placeholder="Поиск продуктов, блюд, партий..."
            aria-label="Поиск"
            value={query}
            onChange={event => { setQuery(event.target.value); setSearchOpen(true) }}
            onFocus={() => setSearchOpen(true)}
            onClick={() => setSearchOpen(true)}
          />
          {searchOpen && query.trim() && (
            <div className="header-popup w-full" tabIndex={0} aria-label="Результаты поиска" role="region">
              <SearchResults query={query} />
            </div>
          )}
        </div>
      )}
      <div className="header-actions">
        {mobile && (
          <button
            type="button"
            className="flex w-11 h-11 items-center justify-center"
            onClick={() => setSearchOpen(true)}
            aria-label="Поиск"
            aria-haspopup="dialog"
          >
            <Search className="w-5 h-5" />
          </button>
        )}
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
            <div className="header-popup w-80">
              <div className="p-3 border-b-2 border-border-light flex flex-wrap gap-2 items-center justify-between">
                <h3 className="font-ui font-bold text-sm">Уведомления</h3>
                <button
                  type="button"
                  className="text-text-muted hover:text-primary text-xs"
                  onClick={() => setRead(new Set(notifications.map(item => item.id)))}
                >
                  Прочитать все
                </button>
              </div>
              <div className="max-h-96 overflow-y-auto">
                {notifications.map((notification) => (
                  <button
                    type="button"
                    key={notification.id}
                    className={clsx(
                      'w-full p-3 text-left hover:bg-bg-secondary border-b border-border-light transition-colors',
                      !read.has(notification.id) && 'bg-bg-tertiary/50',
                    )}
                    onClick={() => setRead(previous => new Set(previous).add(notification.id))}
                  >
                    <div className="flex items-start gap-2">
                      <div className={clsx(
                        'w-2 h-2 mt-1.5 flex-shrink-0 rounded-full',
                        notification.type === 'error' && 'bg-error',
                        notification.type === 'warning' && 'bg-warning',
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
                    {expiring.isPending || stopList.isPending ? 'Загрузка…' : expiring.isError || stopList.isError ? 'Уведомления недоступны' : 'Уведомлений нет'}
                  </div>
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
            <span className="user-name truncate font-body text-sm text-text hidden lg:inline">
              {user?.full_name ?? 'Пользователь'}
            </span>
            <ChevronDown className="w-4 h-4" strokeWidth={2.5} />
          </button>

          {userMenuOpen && (
            <div className="header-popup w-56">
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
      {mobile && searchOpen && (
        <MobileSearchOverlay query={query} onChange={setQuery} onClose={() => setSearchOpen(false)} />
      )}
    </header>
  )
}
