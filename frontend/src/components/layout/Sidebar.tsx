import { NavLink, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import {
  LayoutDashboard,
  Package,
  Utensils,
  BookOpen,
  BarChart3,
  Settings,
  Users,
  ChevronLeft,
  ChevronRight,
  LogOut,
  User,
} from 'lucide-react'
import { clsx } from 'clsx'
import { useState } from 'react'
import { hasRole, ROLE_LABELS } from '../../utils/permissions'
import { Button } from '../ui/Button'

const navigation = [
  { path: '/dashboard', label: 'Дашборд', icon: LayoutDashboard, roles: ['admin', 'manager', 'storekeeper', 'cook'] },
  { path: '/warehouse', label: 'Склад', icon: Package, roles: ['admin', 'manager', 'storekeeper'] },
  { path: '/kitchen', label: 'Кухня', icon: Utensils, roles: ['admin', 'manager', 'cook'] },
  { path: '/recipes', label: 'Рецепты', icon: BookOpen, roles: ['admin', 'manager'] },
  { path: '/reports', label: 'Отчёты', icon: BarChart3, roles: ['admin', 'manager'] },
  { path: '/admin', label: 'Администрирование', icon: Users, roles: ['admin'] },
  { path: '/settings', label: 'Настройки', icon: Settings, roles: ['admin', 'manager', 'storekeeper', 'cook'] },
]

export function Sidebar() {
  const { user, logout } = useAuthStore()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)

  const filteredNav = navigation.filter(item =>
    user && item.roles.includes(user.role)
  )

  return (
    <aside className={clsx('sidebar', collapsed && 'w-20', !collapsed && 'w-72')} aria-label="Основная навигация">
      <div className="sidebar-header">
        {!collapsed && (
          <NavLink to="/dashboard" className="sidebar-logo">
            <div className="w-8 h-8 bg-primary flex items-center justify-center">
              <Package className="w-5 h-5 text-white" strokeWidth={3} />
            </div>
            <span>Grocery Keeper</span>
          </NavLink>
        )}
        {collapsed && (
          <NavLink to="/dashboard" className="sidebar-logo justify-center">
            <div className="w-8 h-8 bg-primary flex items-center justify-center">
              <Package className="w-5 h-5 text-white" strokeWidth={3} />
            </div>
          </NavLink>
        )}
      </div>

      <nav className="sidebar-nav" aria-label="Навигация">
        {filteredNav.map((item) => {
          const isActive = location.pathname === item.path
          const Icon = item.icon

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={clsx(
                'sidebar-nav-item',
                isActive && 'active',
                collapsed && 'justify-center px-0'
              )}
              aria-current={isActive ? 'page' : undefined}
              title={collapsed ? item.label : undefined}
            >
              <Icon className="w-5 h-5 flex-shrink-0" strokeWidth={2.5} />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          )
        })}
      </nav>

      <div className={clsx('p-4 border-t-2 border-border-light', collapsed && 'hidden')}>
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 bg-bg-tertiary rounded-full flex items-center justify-center">
            <User className="w-4 h-4 text-text-secondary" strokeWidth={2.5} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-ui font-bold text-sm truncate">{user?.full_name}</p>
            <p className="text-xs text-text-muted capitalize">{ROLE_LABELS[user?.role as keyof typeof ROLE_LABELS] || user?.role}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          fullWidth
          leftIcon={<LogOut className="w-4 h-4" strokeWidth={2.5} />}
          onClick={logout}
        >
          Выход
        </Button>
      </div>

      <button
        className={clsx(
          'absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2',
          'w-8 h-8 bg-surface border-2 border-border flex items-center justify-center',
          'hover:bg-bg-tertiary transition-colors',
          collapsed && 'rotate-180'
        )}
        onClick={() => setCollapsed(!collapsed)}
        aria-label={collapsed ? 'Раскрыть меню' : 'Свернуть меню'}
        aria-expanded={!collapsed}
      >
        <ChevronLeft className="w-4 h-4" strokeWidth={3} />
      </button>
    </aside>
  )
}