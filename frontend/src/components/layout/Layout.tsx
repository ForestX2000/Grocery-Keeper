import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { clsx } from 'clsx'
import { Sidebar } from './Sidebar'
import { Header } from './Header'

export function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  return (
    <div className={clsx('layout', collapsed && 'sidebar-collapsed')}>
      <Sidebar
        mobileOpen={mobileOpen}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        onNavigate={() => setMobileOpen(false)}
      />
      <Header />

      <button
        type="button"
        className="fixed top-4 left-4 z-[300] min-[769px]:hidden w-11 h-11 bg-surface border-2 border-border rounded-none shadow-lg flex items-center justify-center hover:bg-bg-tertiary transition-colors"
        onClick={() => setMobileOpen((open) => !open)}
        aria-label={mobileOpen ? 'Закрыть меню' : 'Открыть меню'}
        aria-expanded={mobileOpen}
        aria-controls="main-sidebar"
      >
        {mobileOpen ? <X className="w-5 h-5" strokeWidth={3} /> : <Menu className="w-5 h-5" strokeWidth={3} />}
      </button>

      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-[190] min-[769px]:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="main-content">
        <main className="pb-8" role="main">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
