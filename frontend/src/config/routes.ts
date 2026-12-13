import type { ComponentType } from 'react'
import { Activity, Package, Utensils, FileText, BarChart3, Settings, Shield } from 'lucide-react'
import type { RoleEnum } from '../types'
import { DashboardPage } from '../features/dashboard/DashboardPage'
import { WarehousePage } from '../features/warehouse/WarehousePage'
import { KitchenPage } from '../features/kitchen/KitchenPage'
import { RecipesPage } from '../features/recipes/RecipesPage'
import { ReportsPage } from '../features/reports/ReportsPage'
import { SettingsPage } from '../features/settings/SettingsPage'
import { AdminPage } from '../features/admin/AdminPage'

export interface AppRoute {
  path: string
  label: string
  icon: ComponentType<{ className?: string; strokeWidth?: number }>
  component: ComponentType
  roles: RoleEnum[]
}

export const APP_ROUTES: AppRoute[] = [
  {
    path: '/dashboard',
    label: 'Дашборд',
    icon: Activity,
    component: DashboardPage,
    roles: ['admin', 'manager', 'storekeeper', 'cook'],
  },
  {
    path: '/warehouse',
    label: 'Склад',
    icon: Package,
    component: WarehousePage,
    roles: ['admin', 'manager', 'storekeeper'],
  },
  {
    path: '/kitchen',
    label: 'Кухня',
    icon: Utensils,
    component: KitchenPage,
    roles: ['admin', 'manager', 'cook'],
  },
  {
    path: '/recipes',
    label: 'Рецепты',
    icon: FileText,
    component: RecipesPage,
    roles: ['admin', 'manager'],
  },
  {
    path: '/reports',
    label: 'Отчёты',
    icon: BarChart3,
    component: ReportsPage,
    roles: ['admin', 'manager'],
  },
  {
    path: '/settings',
    label: 'Настройки',
    icon: Settings,
    component: SettingsPage,
    roles: ['admin'],
  },
  {
    path: '/admin',
    label: 'Администрирование',
    icon: Shield,
    component: AdminPage,
    roles: ['admin'],
  },
]
