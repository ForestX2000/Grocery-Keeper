import { describe, it, expect, beforeEach, vi } from 'vitest'
import { endpoints } from './client'

describe('API Client', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('endpoints', () => {
    it('has auth endpoints', () => {
      expect(endpoints.auth.login).toBeDefined()
      expect(endpoints.auth.refresh).toBeDefined()
      expect(endpoints.auth.me).toBeDefined()
      expect(endpoints.auth.register).toBeDefined()
    })

    it('has products endpoints', () => {
      expect(endpoints.products.list).toBeDefined()
      expect(endpoints.products.get).toBeDefined()
      expect(endpoints.products.create).toBeDefined()
      expect(endpoints.products.update).toBeDefined()
      expect(endpoints.products.delete).toBeDefined()
    })

    it('has batches endpoints', () => {
      expect(endpoints.batches.list).toBeDefined()
      expect(endpoints.batches.get).toBeDefined()
      expect(endpoints.batches.create).toBeDefined()
      expect(endpoints.batches.update).toBeDefined()
      expect(endpoints.batches.archive).toBeDefined()
      expect(endpoints.batches.fefo).toBeDefined()
    })

    it('has dishes endpoints', () => {
      expect(endpoints.dishes.list).toBeDefined()
      expect(endpoints.dishes.get).toBeDefined()
      expect(endpoints.dishes.create).toBeDefined()
      expect(endpoints.dishes.update).toBeDefined()
      expect(endpoints.dishes.recipe).toBeDefined()
    })

    it('has stock endpoints', () => {
      expect(endpoints.stock.levels).toBeDefined()
      expect(endpoints.stock.movements).toBeDefined()
      expect(endpoints.stock.createMovement).toBeDefined()
      expect(endpoints.stock.inventory).toBeDefined()
      expect(endpoints.stock.prepare).toBeDefined()
      expect(endpoints.stock.availability).toBeDefined()
    })

    it('has stop list endpoints', () => {
      expect(endpoints.stopList.list).toBeDefined()
      expect(endpoints.stopList.recompute).toBeDefined()
      expect(endpoints.stopList.resolve).toBeDefined()
      expect(endpoints.stopList.addManual).toBeDefined()
      expect(endpoints.stopList.removeManual).toBeDefined()
    })

    it('has recommendations endpoints', () => {
      expect(endpoints.recommendations.get).toBeDefined()
      expect(endpoints.recommendations.expiring).toBeDefined()
      expect(endpoints.recommendations.priorityDishes).toBeDefined()
    })
  })

  describe('auth flow', () => {
    it('stores tokens on login', async () => {
      // This would test the actual login flow
      // Implementation depends on mocking the API
    })
  })
})