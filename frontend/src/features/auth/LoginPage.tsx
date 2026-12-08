import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useAuth } from '../../hooks/useAuth'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Card, CardHeader, CardTitle, CardBody } from '../../components/ui/Card'

const loginSchema = z.object({
  email: z.string().email('Некорректный email'),
  password: z.string().min(8, 'Пароль минимум 8 символов'),
})

type LoginForm = z.infer<typeof loginSchema>

export function LoginPage() {
  const { login, isLoading, error } = useAuth()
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
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="w-8 h-8 text-white">
              <path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"></path>
              <path d="M12 22V12"></path>
              <path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"></path>
              <path d="m7.5 4.27 9 5.15"></path>
            </svg>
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
                    {showPassword ? (
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-7-7-7-7h.41A10.07 10.07 0 0 1 5 15c0-1.1.09-2.16.29-3.14l-1.25-1.25A3.45 3.45 0 0 1 5 9c0-2.08 1.43-3.84 3.3-4.39l-1.25-1.25A10.07 10.07 0 0 1 12 2c7 0 7 7 7 7h-.41A10.07 10.07 0 0 1 19 10c0 1.1-.09 2.16-.29 3.14l1.25 1.25A3.45 3.45 0 0 1 19 15c0 2.08-1.43 3.84-3.3 4.39l1.25 1.25z"></path>
                        <line x1="1" y1="1" x2="23" y2="23"></line>
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11-8-11-8z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                      </svg>
                    )}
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
          dev by forestinc.ru
        </p>
      </div>
    </div>
  )
}