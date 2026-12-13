import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, LogOut, Package, X } from 'lucide-react'
import { clsx } from 'clsx'
import { useAuthStore } from '../../store/authStore'
import { APP_ROUTES } from '../../config/routes'
import { Button } from '../ui/Button'

interface SidebarProps {
  mobileOpen: boolean
  collapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  onNavigate?: () => void
}

export function Sidebar({ mobileOpen, collapsed, onCollapsedChange, onNavigate }: SidebarProps) {
  const { user, logout } = useAuthStore()
  const location = useLocation()
  const navigate = useNavigate()
  const [internalCollapsed, setInternalCollapsed] = useState(false)
  const isCollapsed = collapsed ?? internalCollapsed

  const filteredNav = APP_ROUTES.filter((item) => user && item.roles.includes(user.role))

  const handleCollapse = () => {
    const next = !isCollapsed
    if (onCollapsedChange) onCollapsedChange(next)
    else setInternalCollapsed(next)
  }

  const handleLogout = () => {
    logout()
    onNavigate?.()
    navigate('/login', { replace: true })
  }

  return (
    <aside
      id="main-sidebar"
      className={clsx('sidebar', isCollapsed && 'collapsed', mobileOpen && 'open')}
      aria-label="Основная навигация"
    >
      <div className="sidebar-header">
        <NavLink to="/dashboard" className="sidebar-logo" aria-label="Grocery Keeper" onClick={onNavigate}>
          <div className="w-8 h-8 bg-primary flex items-center justify-center flex-shrink-0">
            <Package className="w-5 h-5 text-white" strokeWidth={3} />
          </div>
          {!isCollapsed && <span className="truncate">Grocery Keeper</span>}
        </NavLink>
        {mobileOpen && (
          <button type="button" className="modal-close" onClick={onNavigate} aria-label="Закрыть меню">
            <X className="w-5 h-5" />
          </button>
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
              className={clsx('sidebar-nav-item', isActive && 'active')}
              aria-current={isActive ? 'page' : undefined}
              aria-label={item.label}
              title={isCollapsed ? item.label : undefined}
              onClick={onNavigate}
            >
              <Icon className="w-5 h-5 flex-shrink-0" strokeWidth={2.5} />
              {!isCollapsed && <span>{item.label}</span>}
            </NavLink>
          )
        })}
      </nav>

      <div className={clsx('sidebar-footer', isCollapsed && 'hidden')}>
        <Button
          type="button"
          variant="ghost"
          fullWidth
          leftIcon={<LogOut className="w-4 h-4" strokeWidth={2.5} />}
          onClick={handleLogout}
        >
          Выход
        </Button>
      </div>

      <button
        type="button"
        className="sidebar-collapse-toggle"
        onClick={handleCollapse}
        aria-label={isCollapsed ? 'Раскрыть меню' : 'Свернуть меню'}
        aria-expanded={!isCollapsed}
      >
        {isCollapsed
          ? <ChevronRight className="w-4 h-4" strokeWidth={3} />
          : <ChevronLeft className="w-4 h-4" strokeWidth={3} />}
      </button>
    </aside>
  )
}
