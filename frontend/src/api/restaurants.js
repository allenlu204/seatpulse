/**
 * Restaurant and slot adapter.
 *
 * Currently returns mock data synchronously. When VITE_API_MODE=live is
 * supported (future prompt), these functions will call:
 *   GET /api/restaurants
 *   GET /api/restaurants/:id
 *   GET /api/slots
 *   GET /api/slots?restaurant_id=:id
 *   GET /api/slots/:id
 *
 * TODO (future): confirm exact API path shape against FastAPI router before connecting.
 */

import { mockRestaurants } from '../data/mockRestaurants'
import { mockSlots }       from '../data/mockSlots'
import { assertMockMode }  from './client'

export function listRestaurants() {
  assertMockMode()
  return mockRestaurants
}

export function getRestaurantById(id) {
  assertMockMode()
  return mockRestaurants.find((r) => r.id === id) ?? null
}

export function listSlots() {
  assertMockMode()
  return mockSlots
}

export function listSlotsByRestaurant(restaurantId) {
  assertMockMode()
  return mockSlots.filter((s) => s.restaurantId === restaurantId)
}

export function getSlotById(slotId) {
  assertMockMode()
  return mockSlots.find((s) => s.id === slotId) ?? null
}
