import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { Header } from './Header'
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

describe('Header', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;vi.mocked(useAuthStore).mockReturnValue({
      user: mockUser,
    })
  })

  it('renders search input', () => {
    render(<Header />, { wrapper })

    const searchInput = screen.getByPlaceholderText('Поиск продуктов, блюд, партий...')
    expect(searchInput).toBeInTheDocument()
  })

  it('renders notifications button with badge', () => {
    render(<Header />, { wrapper })

    const notificationsButton = screen.getByLabelText('2 непрочитанных уведомлений')
    expect(notificationsButton).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
  })

  it('shows user name in header button', () => {
    render(<Header />, { wrapper })

    expect(screen.getByText('System Administrator')).toBeInTheDocument()
  })

  it('opens notifications dropdown on click', () => {
    render(<Header />, { wrapper })

    const notificationsButton = screen.getByLabelText('2 непрочитанных уведомлений')
    fireEvent.click(notificationsButton)

    expect(screen.getByText('Уведомления')).toBeInTheDocument()
    expect(screen.getByText('Партия МОЛ-001 истекает завтра')).toBeInTheDocument()
    expect(screen.getByText('Стоп-лист обновлен: 3 блюда недоступны')).toBeInTheDocument()
    expect(screen.getByText('Принята поставка от ООО "Ферма"')).toBeInTheDocument()
  })

  it('opens user menu on click', () => {
    render(<Header />, { wrapper })

    const userButton = screen.getByLabelText('Меню пользователя')
    fireEvent.click(userButton)

    // User menu has the full name, email, and role
    expect(screen.getAllByText('System Administrator')).toHaveLength(2) // header button + user menu
    expect(screen.getByText('admin@example.com')).toBeInTheDocument()
    expect(screen.getByText('ADMIN')).toBeInTheDocument()
    expect(screen.getByText('Профиль')).toBeInTheDocument()
    expect(screen.getByText('Настройки')).toBeInTheDocument()
    expect(screen.getByText('Выход')).toBeInTheDocument()
  })

  it('shows different role labels', () => {
    const roles = [
      { role: 'admin' as const, label: 'ADMIN' },
      { role: 'manager' as const, label: 'MANAGER' },
      { role: 'storekeeper' as const, label: 'STOREKEEPER' },
      { role: 'cook' as const, label: 'COOK' },
    ]

    roles.forEach(({ role, label }) => {
      ;vi.mocked(useAuthStore).mockReturnValue({
        user: { ...mockUser, role },
      })

      const { unmount } = render(<Header />, { wrapper })
      const userButton = screen.getByLabelText('Меню пользователя')
      fireEvent.click(userButton)
      expect(screen.getByText(label)).toBeInTheDocument()
      unmount()
    })
  })
})
