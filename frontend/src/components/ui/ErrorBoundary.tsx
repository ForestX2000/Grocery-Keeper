import { Component, ErrorInfo, ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from './Button'
import { Card, CardBody } from './Card'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application error boundary:', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children

    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-bg">
        <Card className="max-w-lg w-full">
          <CardBody className="text-center space-y-4">
            <AlertTriangle className="w-12 h-12 mx-auto text-error" strokeWidth={2} />
            <h1 className="font-display text-2xl font-extrabold">Не удалось отобразить страницу</h1>
            <p className="text-text-secondary">
              Обновите страницу или вернитесь на дашборд. Если ошибка повторяется, обратитесь к администратору.
            </p>
            <div className="flex justify-center gap-3">
              <Button variant="outline" onClick={() => this.setState({ error: null })}>
                Повторить
              </Button>
              <Button variant="primary" onClick={() => window.location.assign('/dashboard')}>
                На дашборд
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    )
  }
}
