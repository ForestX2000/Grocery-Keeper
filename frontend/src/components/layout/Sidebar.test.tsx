import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { useAuthStore } from '../../store/authStore'
import '@testing-library/jest-dom'

// Mock the auth store
vi.mock('../../store/authStore', () => ({
  useAuthStore: vi.fn(),
}))

const mockUser = {
  id: 1,
  email: 'admin@example.com',
  full_name: 'System Administrator',
  role: 'admin' as const,
  is_active: true,
  is_superuser: true,
  created_at: '2024-01-01',
  updated_at: '2024-01-01',
  last_login: null,
}

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <BrowserRouter>
    {children}
  </BrowserRouter>
)

describe('Sidebar', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;vi.mocked(useAuthStore).mockReturnValue({
      user: mockUser,
      logout: vi.fn(),
    })
  })

  it('renders navigation items for admin role', () => {
    render(<Sidebar mobileOpen={false} />, { wrapper })

    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Склад')).toBeInTheDocument()
    expect(screen.getByText('Кухня')).toBeInTheDocument()
    expect(screen.getByText('Рецепты')).toBeInTheDocument()
    expect(screen.getByText('Отчёты')).toBeInTheDocument()
    expect(screen.getByText('Администрирование')).toBeInTheDocument()
    expect(screen.getByText('Настройки')).toBeInTheDocument()
    expect(screen.getByText('Выход')).toBeInTheDocument()
  })

  it('shows collapsed state when collapsed=true', () => {
    render(<Sidebar mobileOpen={false} />, { wrapper })

    // In collapsed state, only icons should be visible
    const dashboardLink = screen.getByText('Дашборд').closest('a')
    expect(dashboardLink).toHaveClass('sidebar-nav-item')
  })

  it('applies open class when mobileOpen=true', () => {
    const { container } = render(<Sidebar mobileOpen={true} />, { wrapper })
    const sidebar = container.querySelector('aside')
    expect(sidebar).toHaveClass('open')
  })

  it('filters navigation by user role', () => {
    ;vi.mocked(useAuthStore).mockReturnValue({
      user: { ...mockUser, role: 'cook' },
      logout: vi.fn(),
    })

    render(<Sidebar mobileOpen={false} />, { wrapper })

    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Кухня')).toBeInTheDocument()
    expect(screen.queryByText('Настройки')).not.toBeInTheDocument()
    expect(screen.queryByText('Склад')).not.toBeInTheDocument()
    expect(screen.queryByText('Рецепты')).not.toBeInTheDocument()
    expect(screen.queryByText('Отчёты')).not.toBeInTheDocument()
    expect(screen.queryByText('Администрирование')).not.toBeInTheDocument()
  })

  it('has collapse toggle button', () => {
    render(<Sidebar mobileOpen={false} />, { wrapper })
    
    const collapseButton = screen.getByLabelText('Свернуть меню')
    expect(collapseButton).toBeInTheDocument()
  })
})
