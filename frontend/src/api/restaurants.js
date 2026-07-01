/**
 * Restaurant and slot adapter.
 *
 * Mock mode: returns mock data (synchronously wrapped in Promise).
 * Live mode: calls GET /restaurants and GET /restaurants/{id}/slots.
 *
 * Live restaurant normalization:
 *   Backend RestaurantRead only returns id, name.
 *   Presentation metadata (tone, ambiance, concept, description) is merged
 *   from mockRestaurants by name match, with safe fallbacks when no match exists.
 *
 * Live slot normalization:
 *   Backend SlotRead returns id, restaurant_id, starts_at, ends_at, capacity.
 *   confirmedCount and waitlistedCount are NOT returned by the backend.
 *   Live slots use displayState='live_unknown' — the create endpoint is the
 *   source of truth for whether a slot is available or full.
 */

import { mockRestaurants } from '../data/mockRestaurants'
import { mockSlots }       from '../data/mockSlots'
import { API_MODE, apiFetch } from './client'

// Presentation metadata indexed by restaurant name for live-mode merging.
const _metaByName = Object.fromEntries(
  mockRestaurants.map((r) => [r.name, r])
)

function _formatTimeLabel(starts_at, ends_at) {
  const fmt = (iso) =>
    new Date(iso).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  return `${fmt(starts_at)} – ${fmt(ends_at)}`
}

function _formatServiceLabel(starts_at) {
  const d = new Date(starts_at)
  const label = d.getHours() < 15 ? 'Lunch' : 'Dinner'
  const day = d.toLocaleDateString('en-US', { weekday: 'long' })
  return `${label} · ${day}`
}

function _normalizeRestaurant(r) {
  const meta = _metaByName[r.name] ?? {}
  return {
    id: String(r.id),
    name: r.name,
    concept:     meta.concept     ?? '',
    description: meta.description ?? r.name,
    tone:        meta.tone        ?? 'sage',
    visualMood:  meta.visualMood  ?? 'sage',
    ambiance:    meta.ambiance    ?? '',
    imageAlt:    meta.imageAlt    ?? '',
    href:        '/reservation',
  }
}

function _normalizeSlot(s) {
  return {
    id:              String(s.id),
    restaurantId:    String(s.restaurant_id),
    timeLabel:       _formatTimeLabel(s.starts_at, s.ends_at),
    serviceLabel:    _formatServiceLabel(s.starts_at),
    capacity:        s.capacity,
    confirmedCount:  null,  // not returned by backend; hide CapacityMeter in UI
    waitlistedCount: null,  // not returned by backend
    waitlistCapacity: 20,   // service-layer default
    displayState:    'live_unknown',
  }
}

/**
 * Returns the restaurant list.
 * Mock mode: mock restaurants.
 * Live mode: GET /restaurants → normalized.
 */
export async function listRestaurants() {
  if (API_MODE !== 'live') return mockRestaurants

  const { body } = await apiFetch('/restaurants')
  if (!Array.isArray(body)) return []
  return body.map(_normalizeRestaurant)
}

/**
 * Returns slots for a given restaurant.
 * Mock mode: filtered mockSlots.
 * Live mode: GET /restaurants/{restaurantId}/slots → normalized.
 */
export async function listSlotsByRestaurant(restaurantId) {
  if (API_MODE !== 'live') {
    return mockSlots.filter((s) => s.restaurantId === restaurantId)
  }

  const { body } = await apiFetch(`/restaurants/${restaurantId}/slots`)
  if (!Array.isArray(body)) return []
  return body.map(_normalizeSlot)
}

// ── Sync helpers used only in mock-specific paths ──────────────────────────

export function getRestaurantById(id) {
  return mockRestaurants.find((r) => r.id === id) ?? null
}

export function listSlots() {
  return mockSlots
}

export function getSlotById(slotId) {
  return mockSlots.find((s) => s.id === slotId) ?? null
}
