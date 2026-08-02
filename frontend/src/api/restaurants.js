/**
 * Restaurant and slot adapter.
 *
 * Mock mode: returns mock data (synchronously wrapped in Promise).
 * Live mode: calls GET /restaurants and GET /restaurants/{id}/slots.
 *
 * Live restaurant normalization:
 *   Backend RestaurantRead only returns id, name.
 *   Backend restaurant id is preserved as the source of truth for all API calls.
 *   backendName retains the original DB name; displayName is the product-facing label.
 *   Presentation metadata merges from _LIVE_DISPLAY_MAP first, then mock metadata by displayName.
 *
 * Live filtering:
 *   Backend test/infra restaurants (JMeter, Idempotency Test, etc.) are hidden from
 *   the product-facing list. They are never shown to users. backendName is kept internally
 *   so that if a restaurant passes the filter, the correct id is used for API calls.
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

// Presentation metadata indexed by name for live-mode merging (keyed by display name).
const _metaByName = Object.fromEntries(
  mockRestaurants.map((r) => [r.name, r])
)

// Maps known backend restaurant names to product display metadata.
// backendName is preserved on the normalized object; displayName is shown to users.
const _LIVE_DISPLAY_MAP = {
  'Demo Restaurant': {
    displayName: 'Glasshouse Bistro',
  },
  'Reservation Demo Restaurant': {
    displayName: 'Courtyard Table',
  },
}

// Backend names that contain test/infra data — hidden from the product-facing list.
const _TEST_PATTERNS = [
  /transaction\s+test/i,
  /cancellation\s+test/i,
  /idempotency\s+test/i,
  /jmeter/i,
  /load\s+test/i,
]

function _isProductVisible(backendName) {
  return !_TEST_PATTERNS.some((p) => p.test(backendName))
}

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
  const backendName = r.name
  const mapped      = _LIVE_DISPLAY_MAP[backendName]
  const displayName = mapped?.displayName ?? backendName
  // Presentation metadata keyed by displayName so mapped restaurants inherit mock visuals.
  const meta = _metaByName[displayName] ?? _metaByName[backendName] ?? {}
  return {
    id:           String(r.id),
    backendName,
    name:         displayName,
    displayName,
    concept:      meta.concept     ?? 'Dining',
    description:  meta.description ?? 'Choose a time and reserve a seat.',
    tone:         meta.tone        ?? 'sage',
    visualMood:   meta.visualMood  ?? 'sage',
    ambiance:     meta.ambiance    ?? '',
    imageAlt:     meta.imageAlt    ?? '',
    href:         '/reservation',
    source:       'live',
  }
}

function _normalizeSlot(s) {
  return {
    id:              String(s.id),
    restaurantId:    String(s.restaurant_id),
    startsAt:        s.starts_at, // raw ISO timestamp — source of truth for date-grouping in the UI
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
  return body
    .map(_normalizeRestaurant)
    .filter((r) => _isProductVisible(r.backendName))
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
