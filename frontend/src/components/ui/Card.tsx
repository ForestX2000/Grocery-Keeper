import { forwardRef, HTMLAttributes } from 'react'
import { clsx } from 'clsx'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'stat'
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className = '', variant = 'default', children, ...props }, ref) => {
    const variantClasses = {
      default: 'card',
      stat: 'stat-card',
    }

    return (
      <div
        ref={ref}
        className={clsx(variantClasses[variant], className)}
        {...props}
      >
        {children}
      </div>
    )
  }
)

Card.displayName = 'Card'

export function CardHeader({ className = '', children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={clsx('card-header', className)} {...props}>
      {children}
    </div>
  )
}

export function CardTitle({ className = '', children, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={clsx('card-title', className)} {...props}>
      {children}
    </h3>
  )
}

export function CardBody({ className = '', children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={clsx('card-body', className)} {...props}>
      {children}
    </div>
  )
}

export function CardFooter({ className = '', children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={clsx('card-footer', 'flex items-center justify-end gap-3 border-t-2 border-border-light pt-4', className)} {...props}>
      {children}
    </div>
  )
}

export function StatValue({ className = '', children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={clsx('stat-value', className)} {...props}>
      {children}
    </div>
  )
}

export function StatLabel({ className = '', children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={clsx('stat-label', className)} {...props}>
      {children}
    </div>
  )
}

export function StatTrend({ className = '', positive = true, children, ...props }: HTMLAttributes<HTMLDivElement> & { positive?: boolean }) {
  return (
    <div className={clsx('stat-trend', positive ? 'positive' : 'negative', className)} {...props}>
      {children}
    </div>
  )
}