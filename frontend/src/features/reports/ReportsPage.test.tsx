import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { fireEvent, waitFor } from '@testing-library/dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { ReportsPage } from './ReportsPage'
import '@testing-library/jest-dom'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
})

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      {children}
    </BrowserRouter>
  </QueryClientProvider>
)

describe('ReportsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders report tabs', () => {
    render(<ReportsPage />, { wrapper })
    
    expect(screen.getByText('Отчёты и аналитика')).toBeInTheDocument()
    expect(screen.getByText('Сводка')).toBeInTheDocument()
    expect(screen.getByText('По блюдам')).toBeInTheDocument()
    expect(screen.getByText('Списания')).toBeInTheDocument()
    expect(screen.getByText('Оборачиваемость')).toBeInTheDocument()
  })

  it('switches tabs', async () => {
    render(<ReportsPage />, { wrapper })
    
    expect(screen.getByText('Сводка')).toBeInTheDocument()
    
    fireEvent.click(screen.getByText('По блюдам'))
    await waitFor(() => {
      expect(screen.getByText('Детализация по блюдам')).toBeInTheDocument()
    })
    
    fireEvent.click(screen.getByText('Списания'))
    await waitFor(() => {
      expect(screen.getByText('Списания и потери')).toBeInTheDocument()
    })
  })

  it('shows loading state', () => {
    render(<ReportsPage />, { wrapper })
    
    expect(screen.getByText('Загрузка отчётов...')).toBeInTheDocument()
  })
})