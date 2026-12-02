import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useAuth } from '../../hooks/useAuth'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Card, CardHeader, CardTitle, CardBody } from '../../components/ui/Card'
import { Package } from 'lucide-react'
import { clsx } from 'clsx'

const loginSchema = z.object({
  email: z.string().email('Некорректный email'),
  password: z.string().min(8, 'Пароль минимум 8 символов'),
})

type LoginForm = z.infer<typeof loginSchema>

export function LoginPage() {
  const { login, isLoading, error, clearError } = useAuth()
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: 'admin@grocery-keeper.local',
      password: 'ChangeMe123!',
    },
  })

  const onSubmit = async (data: LoginForm) => {
    try {
      await login(data.email, data.password)
    } catch {
      // Error handled in store
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-secondary p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-primary mb-4">
            <Package className="w-8 h-8 text-white" strokeWidth={3} />
          </div>
          <h1 className="font-display font-extrabold text-4xl text-primary mb-2">
            Grocery Keeper
          </h1>
          <p className="text-text-secondary">Система управления складом ресторана</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Вход в систему</CardTitle>
          </CardHeader>
          <CardBody>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              {error && (
                <div className="p-3 bg-error/10 border-2 border-error text-error text-sm" role="alert">
                  {error}
                </div>
              )}

              <Input
                {...register('email')}
                label="Email"
                type="email"
                placeholder="admin@grocery-keeper.local"
                error={errors.email?.message}
                autoComplete="email"
                disabled={isLoading}
              />

              <Input
                {...register('password')}
                label="Пароль"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                error={errors.password?.message}
                autoComplete="current-password"
                disabled={isLoading}
                rightIcon={
                  <button
                    type="button"
                    className="text-text-muted hover:text-primary"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                  >
                    {showPassword ? '🙈' : '👁'}
                  </button>
                }
              />

              <Button type="submit" variant="primary" fullWidth size="lg" loading={isLoading}>
                Войти
              </Button>
            </form>

            <div className="mt-6 p-3 bg-bg-tertiary border border-border-light text-xs text-text-muted">
              <p className="font-bold mb-1">Демо доступ:</p>
              <p>Email: admin@grocery-keeper.local</p>
              <p>Пароль: ChangeMe123!</p>
            </div>
          </CardBody>
        </Card>

        <p className="text-center text-text-muted text-sm mt-6">
          Brutalist Inventory Management System
        </p>
      </div>
    </div>
  )
}