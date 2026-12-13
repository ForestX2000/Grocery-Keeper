import type { ComponentType } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  BarChart3,
  BookOpen,
  LayoutDashboard,
  Package,
  Settings,
  Users,
  Utensils,
} from 'lucide-react'
import type { RoleEnum } from '../types'
import { DashboardPage } from '../features/dashboard/DashboardPage'
import { WarehousePage } from '../features/warehouse/WarehousePage'
import { KitchenPage } from '../features/kitchen/KitchenPage'
import { RecipesPage } from '../features/recipes/RecipesPage'
import { ReportsPage } from '../features/reports/ReportsPage'
import { AdminPage } from '../features/admin/AdminPage'
import { SettingsPage } from '../features/settings/SettingsPage'

export const ALL_ROLES: RoleEnum[] = ['admin', 'manager', 'storekeeper', 'cook']
export const MANAGER_ROLES: RoleEnum[] = ['admin', 'manager']

export interface AppRoute {
  path: string
  label: string
  icon: LucideIcon
  roles: RoleEnum[]
  component: ComponentType
}

export const APP_ROUTES: AppRoute[] = [
  { path: '/dashboard', label: 'Дашборд', icon: LayoutDashboard, roles: ALL_ROLES, component: DashboardPage },
  { path: '/warehouse', label: 'Склад', icon: Package, roles: ['admin', 'manager', 'storekeeper'], component: WarehousePage },
  { path: '/kitchen', label: 'Кухня', icon: Utensils, roles: ['admin', 'manager', 'cook'], component: KitchenPage },
  { path: '/recipes', label: 'Рецепты', icon: BookOpen, roles: MANAGER_ROLES, component: RecipesPage },
  { path: '/reports', label: 'Отчёты', icon: BarChart3, roles: MANAGER_ROLES, component: ReportsPage },
  { path: '/admin', label: 'Администрирование', icon: Users, roles: ['admin'], component: AdminPage },
  { path: '/settings', label: 'Настройки', icon: Settings, roles: ALL_ROLES, component: SettingsPage },
]
