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
 * Live slot normalization (API-SLOT-02):
 *   Backend GET /restaurants/{id}/slots now additionally returns
 *   confirmed_remaining, waitlist_remaining, can_reserve, can_join_waitlist,
 *   is_waitlist_full (SlotAvailabilityRead) — a read-only, advisory snapshot
 *   computed server-side from the same status-counting rule the reservation
 *   create transaction uses. The frontend passes these booleans straight
 *   through; it does not recompute or reinterpret them from raw counts.
 *   These fields do not guarantee a later POST /reservations will succeed —
 *   the create endpoint remains the sole authority; 409 handling in
 *   Reservation.jsx is unchanged.
 *   confirmedCount/displayState are derived one-to-one from the passed-through
 *   booleans for backward compatibility with pre-existing consumers
 *   (ReservationForm.jsx's waitlistDisabled check, its "Availability" summary
 *   row) — not an independent recomputation of availability semantics.
 *   waitlistedCount/waitlistCapacity are intentionally left null: the backend
 *   read model does not expose the raw waitlist capacity/count (only
 *   waitlist_remaining), and fabricating one would violate the "no fabricated
 *   counts in live mode" rule.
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
  // Pass-through only — canReserve/canJoinWaitlist/isWaitlistFull come
  // directly from the backend's SlotAvailabilityRead fields. The frontend
  // never derives these from confirmed_remaining/waitlist_remaining itself.
  const canReserve      = Boolean(s.can_reserve)
  const canJoinWaitlist = Boolean(s.can_join_waitlist)
  const isWaitlistFull  = Boolean(s.is_waitlist_full)

  // One-to-one mapping to the pre-existing displayState vocabulary so
  // ReservationForm.jsx's existing waitlistDisabled check and "Availability"
  // summary row keep working unchanged — not a re-derivation of availability,
  // just a label chosen from the three booleans already computed by the backend.
  const displayState = canReserve
    ? 'available'
    : canJoinWaitlist
      ? 'full_waitlist_available'
      : 'waitlist_full'

  return {
    id:                String(s.id),
    restaurantId:      String(s.restaurant_id),
    startsAt:          s.starts_at, // raw ISO timestamp — source of truth for date-grouping in the UI
    timeLabel:         _formatTimeLabel(s.starts_at, s.ends_at),
    serviceLabel:      _formatServiceLabel(s.starts_at),
    capacity:          s.capacity,
    confirmedRemaining: s.confirmed_remaining,
    waitlistRemaining:  s.waitlist_remaining,
    canReserve,
    canJoinWaitlist,
    isWaitlistFull,
    // Derived only for backward compatibility with existing readers of the
    // legacy field names (ReservationForm.jsx). confirmedCount is exact
    // (capacity - confirmed_remaining, both backend-sourced); waitlistedCount
    // and waitlistCapacity are left null rather than fabricated, since the
    // backend read model does not expose the raw waitlist count/capacity.
    confirmedCount:   s.capacity - s.confirmed_remaining,
    waitlistedCount:  null,
    waitlistCapacity: null,
    displayState,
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
