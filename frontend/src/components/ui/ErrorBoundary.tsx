import { Component, ErrorInfo, ReactNode } from 'react'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

/**
 * Catch-all error boundary that keeps a crashed branch from blanking the
 * whole app. Renders children when healthy, a friendly fallback otherwise.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // eslint-disable-next-line no-console
    console.error('[ErrorBoundary] Uncaught error:', error, errorInfo.componentStack)
  }

  reset = (): void => {
    this.setState({ hasError: false, error: null })
  }

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback
      return (
        <div
          className="flex flex-col items-center justify-center min-h-screen p-6 text-center"
          role="alert"
          aria-live="polite"
        >
          <h2 className="text-2xl font-bold text-error">Что-то пошло не так</h2>
          <p className="mt-2 text-text-muted">
            {this.state.error?.message || 'Произошла неизвестная ошибка'}
          </p>
          <button
            type="button"
            onClick={this.reset}
            className="btn btn-primary mt-6"
          >
            Попробовать снова
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
