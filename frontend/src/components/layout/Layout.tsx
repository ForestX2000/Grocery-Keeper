import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { clsx } from 'clsx'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { Dialog } from '../ui/Dialog'

export function Layout() {
  const [mobileQuery] = useState(() => window.matchMedia('(max-width: 768px)'))
  const [mobile, setMobile] = useState(mobileQuery.matches)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()

  useEffect(() => {
    const onChange = () => {
      setMobile(mobileQuery.matches)
      setMobileOpen(false)
    }
    mobileQuery.addEventListener('change', onChange)
    return () => mobileQuery.removeEventListener('change', onChange)
  }, [mobileQuery])

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  return (
    <div className={clsx('layout', !mobile && collapsed && 'sidebar-collapsed')}>
      {mobile ? (
        <>
          <button
            type="button"
            className="fixed top-3.5 left-4 z-[210] w-11 h-11 bg-surface border-2 border-border shadow-sm flex items-center justify-center"
            onClick={() => setMobileOpen(true)}
            aria-label="Открыть меню"
            aria-haspopup="dialog"
            aria-expanded={mobileOpen}
          >
            <Menu className="w-5 h-5" strokeWidth={3} />
          </button>
          {mobileOpen && (
            <Dialog label="Главное меню" className="menu-dialog" onClose={() => setMobileOpen(false)}>
              <Sidebar mobileOpen onNavigate={() => setMobileOpen(false)} />
            </Dialog>
          )}
        </>
      ) : (
        <Sidebar mobileOpen={false} collapsed={collapsed} onCollapsedChange={setCollapsed} />
      )}
      <Header mobile={mobile} />
      <div className="main-content">
        <main className="pb-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
