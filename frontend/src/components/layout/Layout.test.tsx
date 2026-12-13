import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { Layout } from './Layout'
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

describe('Layout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;vi.mocked(useAuthStore).mockReturnValue({
      user: mockUser,
      logout: vi.fn(),
    })
  })

  it('renders sidebar and header', () => {
    render(
      <BrowserRouter>
        <Layout />
      </BrowserRouter>
    )

    expect(screen.getByText('Grocery Keeper')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Поиск продуктов, блюд, партий...')).toBeInTheDocument()
    expect(screen.getByText('System Administrator')).toBeInTheDocument()
  })

  it('shows mobile menu button in DOM', () => {
    render(
      <BrowserRouter>
        <Layout />
      </BrowserRouter>
    )

    const mobileToggle = document.querySelector('button[aria-label="Открыть меню"]')
    expect(mobileToggle).toBeInTheDocument()
  })

  it('toggles mobile sidebar when hamburger clicked', () => {
    render(
      <BrowserRouter>
        <Layout />
      </BrowserRouter>
    )

    const mobileToggle = screen.getByLabelText('Открыть меню')
    expect(mobileToggle).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(mobileToggle)
    expect(mobileToggle).toHaveAttribute('aria-expanded', 'true')

    const sidebar = document.querySelector('aside.sidebar')
    expect(sidebar).toHaveClass('open')
  })

  it('closes mobile sidebar when overlay clicked', () => {
    render(
      <BrowserRouter>
        <Layout />
      </BrowserRouter>
    )

    const mobileToggle = screen.getByLabelText('Открыть меню')
    fireEvent.click(mobileToggle)

    const overlay = document.querySelector('div[aria-hidden="true"]')
    expect(overlay).toBeInTheDocument()

    fireEvent.click(overlay!)
    expect(mobileToggle).toHaveAttribute('aria-expanded', 'false')
  })
})
