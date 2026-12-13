export interface User {
  id: number
  email: string
  full_name: string
  role: RoleEnum
  is_active: boolean
  is_superuser: boolean
  created_at: string
  updated_at: string
  last_login: string | null
}

export type RoleEnum = 'admin' | 'manager' | 'storekeeper' | 'cook'

export interface LoginRequest {
  email: string
  password: string
}

export interface Token {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
}

export interface Category {
  id: number
  name: string
  description: string | null
  sort_order: number
  is_active: boolean
}

export interface Product {
  id: number
  sku: string
  name: string
  description: string | null
  category_id: number | null
  unit: string
  min_stock_level: number
  is_active: boolean
  created_at: number
  updated_at: number
  category?: Category
  batches?: Batch[]
  total_stock?: number
}

export interface Batch {
  id: number
  product_id: number
  batch_number: string
  quantity_received: number
  quantity_remaining: number
  unit_cost: number
  produced_at: string
  expires_at: string
  received_at: string
  supplier: string | null
  notes: string | null
  created_by: number | null
  is_archived: boolean
  product?: Product
  created_by_user?: User
}

export interface Dish {
  id: number
  code: string
  name: string
  description: string | null
  category: string | null
  sale_price: number
  is_active: boolean
  popularity_score: number
  prep_time_minutes: number | null
  created_at: number
  updated_at: number
  recipe_items?: RecipeItem[]
  recipe_revision?: string
  available_portions?: number
  is_in_stop_list?: boolean
  stop_list_reason?: string | null
}

export interface RecipeItem {
  id: number
  dish_id: number
  product_id: number
  quantity_per_portion: number
  unit: string
  notes: string | null
  sort_order: number
  product?: Product
}

export interface StockMovement {
  id: number
  batch_id: number
  movement_type: MovementType
  quantity: number
  quantity_before: number
  quantity_after: number
  user_id: number | null
  reference_id: number | null
  reference_type: string | null
  notes: string | null
  created_at: string
  batch?: Batch
  user?: User
}

export type MovementType = 'in' | 'out' | 'waste' | 'inventory' | 'return'

export interface StopListEntry {
  id: number
  dish_id: number
  reason: string
  missing_product_id: number | null
  auto_generated: boolean
  resolved_at: string | null
  resolved_by: number | null
  created_at: string
  dish?: Dish
  missing_product?: Product
}

export interface PriorityDish {
  dish_id: number
  dish_code: string
  dish_name: string
  category: string | null
  sale_price: number
  available_portions: number
  urgency_score: number
  popularity_score: number
  expiring_ingredients: ExpiringBatch[]
}

export interface ExpiringBatch {
  batch_id: number
  batch_number: string
  product_id: number
  product_name: string
  product_sku: string
  quantity_remaining: number
  unit: string
  produced_at: string
  expires_at: string
  days_until_expiry: number
  supplier: string | null
}

export interface RecommendationResponse {
  priority_dishes: PriorityDish[]
  expiring_soon: ExpiringBatch[]
  expiring_today: ExpiringBatch[]
  total_expiring_value: number
}

export interface StockLevel {
  product_id: number
  product_name: string
  product_sku: string
  unit: string
  total_quantity: number
  total_value: number
  batches_count: number
  earliest_expiry: string | null
  is_low_stock: boolean
  min_stock_level: number
}

export interface DishPreparationRequest {
  dish_id: number
  portions: number
  notes?: string
}

export interface DishPreparationResponse {
  dish_id: number
  portions: number
  written_off_batches: BatchWriteOff[]
  total_cost: number
}

export interface BatchWriteOff {
  batch_id: number
  quantity: number
}

export interface InventoryAdjustment {
  batch_id: number
  new_quantity: number
  notes?: string
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  size: number
  pages: number
}
