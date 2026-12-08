import type { RoleEnum } from '../types'

export const ROLE_PERMISSIONS: Record<RoleEnum, string[]> = {
  admin: ['*'],
  manager: [
    'products:read', 'products:write',
    'batches:read', 'batches:write',
    'dishes:read', 'dishes:write',
    'stock:read', 'stock:write',
    'stop_list:read', 'stop_list:write',
    'recommendations:read',
    'reports:read', 'users:read',
  ],
  storekeeper: [
    'products:read',
    'batches:read', 'batches:write',
    'stock:read', 'stock:write',
    'recommendations:read',
  ],
  cook: [
    'dishes:read',
    'stock:read',
    'stop_list:read',
    'recommendations:read',
  ],
}

export const ROLE_LABELS: Record<RoleEnum, string> = {
  admin: 'Администратор',
  manager: 'Менеджер',
  storekeeper: 'Кладовщик',
  cook: 'Повар',
}

export const ROLE_SHORT_LABELS: Record<RoleEnum, string> = {
  admin: 'ADMIN',
  manager: 'MANAGER',
  storekeeper: 'STOREKEEPER',
  cook: 'COOK',
}

export const ROLE_HIERARCHY: RoleEnum[] = ['cook', 'storekeeper', 'manager', 'admin']

export function hasPermission(userRole: RoleEnum, permission: string): boolean {
  const permissions = ROLE_PERMISSIONS[userRole] || []
  return permissions.includes('*') || permissions.includes(permission)
}

export function hasAnyPermission(userRole: RoleEnum, permissions: string[]): boolean {
  return permissions.some(p => hasPermission(userRole, p))
}

export function hasAllPermissions(userRole: RoleEnum, permissions: string[]): boolean {
  return permissions.every(p => hasPermission(userRole, p))
}

export function canAccessRoute(userRole: RoleEnum, allowedRoles: RoleEnum[]): boolean {
  return allowedRoles.includes(userRole)
}

export function getRoleLevel(role: RoleEnum): number {
  return ROLE_HIERARCHY.indexOf(role)
}

export function isRoleHigherOrEqual(userRole: RoleEnum, targetRole: RoleEnum): boolean {
  return getRoleLevel(userRole) >= getRoleLevel(targetRole)
}

export function hasRole(userRole: RoleEnum, roles: RoleEnum | RoleEnum[]): boolean {
  const roleArray = Array.isArray(roles) ? roles : [roles]
  return roleArray.includes(userRole)
}