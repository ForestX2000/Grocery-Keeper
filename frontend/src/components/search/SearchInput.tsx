import type { InputHTMLAttributes } from 'react'
import { clsx } from 'clsx'
import { Search } from 'lucide-react'
import { Input } from '../ui/Input'

export function SearchInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Input
      {...props}
      type="search"
      className={clsx('text-ellipsis', className)}
      leftIcon={<Search className="w-4 h-4" aria-hidden="true" />}
    />
  )
}
