import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { Layout } from './Layout'
import { useAuthStore } from '../../store/authStore'
import '@testing-library/jest-dom'

// Mock the auth store
vi.mock('../../store/authStore', () => ({
  useAuthStore: vi.fn(),
}))

vi.mock('../../hooks/useInventoryAlerts', () => ({
  useInventoryAlerts: () => ({ expiring: { data: [] }, stopList: { data: [] } }),
}))

// jsdom does not implement the modal methods.
Object.defineProperties(HTMLDialogElement.prototype, {
  showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true } },
  close: { configurable: true, value(this: HTMLDialogElement) { this.open = false } },
})

function renderLayout(mobile = false) {
  const mediaQuery = new EventTarget()
  vi.spyOn(window, 'matchMedia').mockImplementation(query => Object.assign(mediaQuery, {
    matches: mobile,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }))
  return render(<BrowserRouter><Layout /></BrowserRouter>)
}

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

describe('Layout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;vi.mocked(useAuthStore).mockReturnValue({
      user: mockUser,
      logout: vi.fn(),
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders sidebar and header', () => {
    renderLayout()

    expect(screen.getByText('Grocery Keeper')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Поиск продуктов, блюд, партий...')).toBeInTheDocument()
    expect(screen.getByText('System Administrator')).toBeInTheDocument()
  })

  it('shows the mobile menu and search controls at a narrow width', () => {
    renderLayout(true)

    expect(screen.getByRole('button', { name: 'Открыть меню' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Поиск' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('toggles mobile sidebar when hamburger clicked', () => {
    renderLayout(true)

    const mobileToggle = screen.getByLabelText('Открыть меню')
    expect(mobileToggle).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(mobileToggle)
    expect(mobileToggle).toHaveAttribute('aria-expanded', 'true')

    expect(screen.getByRole('dialog', { name: 'Главное меню' })).toBeVisible()
    expect(screen.getByRole('complementary', { name: 'Основная навигация' })).toHaveClass('open')
  })

  it('closes the mobile menu with its close button', () => {
    renderLayout(true)

    const mobileToggle = screen.getByLabelText('Открыть меню')
    fireEvent.click(mobileToggle)

    fireEvent.click(screen.getByRole('button', { name: 'Закрыть меню' }))
    expect(mobileToggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('dialog', { name: 'Главное меню' })).not.toBeInTheDocument()
  })
})
