/**
 * Reservation adapter.
 *
 * simulateReservationOutcome() mirrors the backend logic in
 * app/services/reservation.py — the mapping is intentional:
 *
 *   available               → confirmed
 *   full_no_waitlist        → slot_full  (allow_waitlist ignored)
 *   waitlist_full           → waitlist_full
 *   full_waitlist_available + allow_waitlist=true  → waitlisted
 *   full_waitlist_available + allow_waitlist=false → slot_full
 *
 * createReservation(input) is the primary entry point.
 *   Mock mode: calls simulateReservationOutcome, returns { outcome, ... } synchronously.
 *   Live mode: POSTs to /reservations, maps status codes to the same outcome shape.
 *
 * Return shape:
 *   {
 *     outcome:      'confirmed'|'waitlisted'|'slot_full'|'waitlist_full'|'error',
 *     reservation:  ReservationRead | null   (live mode only, null in mock mode),
 *     isReplay:     boolean                  (true if HTTP 200 idempotency replay),
 *     errorDetail:  string | null            (machine-readable error key on failure),
 *   }
 *
 * Status semantics (must not be violated):
 *   confirmed, waitlisted, cancelled — persisted reservation statuses
 *   slot_full, waitlist_full         — API creation outcome codes (not persisted statuses)
 *   idempotency_replay               — signaled by HTTP 200 vs 201, NOT a status field
 *
 * Known integration gap (documented in apiContractNotes.js):
 *   In live mode, slot.id is a mock slug (e.g. 'ct-lunch-sat'), not a backend UUID.
 *   Pydantic will reject this with HTTP 422 until real slot UUIDs are available.
 *   Full live slot integration is blocked until SlotRead exposes confirmed_count.
 */

import { API_MODE, assertMockMode, apiFetch } from './client'
import { SCENARIO_DETAIL, SCENARIO_OPTIONS }   from '../data/mockConfirmation'
import {
  mockWaitlistQueue,
  DEMO_SLOT_ID,
  DEMO_RESTAURANT_ID,
}                                              from '../data/mockWaitlistQueue'

/**
 * Pure simulation of the reservation creation outcome for a given slot.
 * Moved here from Reservation.jsx to centralise the mapping logic.
 *
 * @param {object} slot - slot object from mockSlots
 * @param {boolean} allowWaitlist - whether the guest checked "join waitlist if full"
 * @returns {'confirmed'|'waitlisted'|'slot_full'|'waitlist_full'}
 */
export function simulateReservationOutcome(slot, allowWaitlist) {
  if (slot.displayState === 'available')        return 'confirmed'
  if (slot.displayState === 'full_no_waitlist') return 'slot_full'
  if (slot.displayState === 'waitlist_full')    return 'waitlist_full'
  // full_waitlist_available
  return allowWaitlist ? 'waitlisted' : 'slot_full'
}

/**
 * Creates a reservation.
 *
 * In mock mode: returns a simulated outcome immediately (no network call).
 * In live mode: POSTs to POST /reservations with the schema-correct request body.
 *
 * @param {{
 *   slot:         object,   // mock slot object (required for displayState in mock mode)
 *   slotId:       string,   // slot ID sent as slot_id (should be backend UUID in live mode)
 *   allowWaitlist: boolean,
 * }} input
 * @returns {Promise<{
 *   outcome:     'confirmed'|'waitlisted'|'slot_full'|'waitlist_full'|'error',
 *   reservation: object | null,
 *   isReplay:    boolean,
 *   errorDetail: string | null,
 * }>}
 */
export async function createReservation(input) {
  // ── Mock mode ────────────────────────────────────────────────────────────
  if (API_MODE === 'mock') {
    const outcome = simulateReservationOutcome(input.slot, input.allowWaitlist)
    return { outcome, reservation: null, isReplay: false, errorDetail: null }
  }

  // ── Live mode ─────────────────────────────────────────────────────────────
  // ReservationCreate schema: { slot_id, customer_id, idempotency_key, allow_waitlist }
  // customer_id is a client-side UUID — no auth/login system exists.
  // partySize, name, email, phone are NOT sent — they are not in the backend schema.
  const requestBody = {
    slot_id:         input.slotId ?? input.slot.id,
    customer_id:     crypto.randomUUID(),
    idempotency_key: crypto.randomUUID(),
    allow_waitlist:  Boolean(input.allowWaitlist),
  }

  let response
  try {
    response = await apiFetch('/reservations', {
      method: 'POST',
      body: JSON.stringify(requestBody),
    })
  } catch (networkError) {
    return {
      outcome: 'error',
      reservation: null,
      isReplay: false,
      errorDetail: networkError.message,
    }
  }

  const { status, body } = response

  // 201 new reservation | 200 idempotency replay
  // reservation.status from the backend is 'confirmed' or 'waitlisted'
  if (status === 201 || status === 200) {
    return {
      outcome:     body?.status ?? 'confirmed',
      reservation: body,
      isReplay:    status === 200,
      errorDetail: null,
    }
  }

  // 409 conflict — slot_full, waitlist_full, duplicate, key conflict
  if (status === 409) {
    const detail = body?.detail ?? 'conflict'
    if (detail === 'slot_full' || detail === 'waitlist_full') {
      return { outcome: detail, reservation: null, isReplay: false, errorDetail: detail }
    }
    // duplicate_active_reservation | idempotency_key_conflict | other
    return { outcome: 'error', reservation: null, isReplay: false, errorDetail: detail }
  }

  // 404 slot not found
  if (status === 404) {
    return { outcome: 'error', reservation: null, isReplay: false, errorDetail: 'slot_not_found' }
  }

  // 422 Unprocessable Entity — Pydantic validation error.
  // Happens when mock slug IDs are sent as UUIDs (known gap; see module docstring).
  if (status === 422) {
    const firstError = body?.detail?.[0]?.msg ?? 'validation_error'
    return { outcome: 'error', reservation: null, isReplay: false, errorDetail: `validation_error: ${firstError}` }
  }

  // Unexpected status
  return {
    outcome: 'error',
    reservation: null,
    isReplay: false,
    errorDetail: `server_error_${status}`,
  }
}

/**
 * Cancels a reservation.
 *
 * In mock mode: simulates the cancel outcome based on `currentStatus` and `hasWaitlistEntries`.
 * In live mode: calls POST /reservations/{reservationId}/cancel (no request body).
 *
 * Semantic rules enforced here:
 *   - Cancelling confirmed may promote the oldest waitlisted entry (FIFO, backend-atomically).
 *   - Cancelling waitlisted does NOT trigger promotion — waitlisted entries never held confirmed capacity.
 *   - Backend cancel endpoint returns only the cancelled reservation, NOT the promoted entry.
 *   - Live mode sets promotion.occurred = 'unknown' for confirmed cancel (conservative).
 *
 * @param {{
 *   reservationId: string,
 *   currentStatus?: 'confirmed' | 'waitlisted' | 'cancelled',
 *   hasWaitlistEntries?: boolean,
 * }} input
 * @returns {Promise<{
 *   outcome: 'cancelled' | 'already_cancelled' | 'reservation_not_found' | 'error',
 *   reservation: object | null,
 *   promotion: { occurred: boolean | 'unknown', promotedEntry: object | null, explanation: string },
 *   errorDetail: string | null,
 *   httpStatus: number | null,
 *   isLive: boolean,
 * }>}
 */
export async function cancelReservation(input) {
  const {
    reservationId,
    currentStatus = 'confirmed',
    hasWaitlistEntries = false,
  } = input

  // ── Mock mode ────────────────────────────────────────────────────────────
  if (API_MODE === 'mock') {
    if (currentStatus === 'cancelled') {
      return {
        outcome: 'already_cancelled',
        reservation: null,
        promotion: {
          occurred: false,
          promotedEntry: null,
          explanation: 'Reservation was already cancelled. The backend returns this record unchanged (idempotent cancel). No capacity was re-released and no promotion occurred.',
        },
        errorDetail: null,
        httpStatus: 200,
        isLive: false,
      }
    }

    if (currentStatus === 'waitlisted') {
      return {
        outcome: 'cancelled',
        reservation: null,
        promotion: {
          occurred: false,
          promotedEntry: null,
          explanation: 'Cancelling a waitlisted reservation does not trigger promotion. Waitlisted entries never held confirmed capacity — the confirmed count for this slot is unchanged. The DB invariant confirmed_count ≤ capacity is preserved.',
        },
        errorDetail: null,
        httpStatus: 200,
        isLive: false,
      }
    }

    // currentStatus === 'confirmed'
    if (hasWaitlistEntries) {
      const oldest = mockWaitlistQueue[0]
      return {
        outcome: 'cancelled',
        reservation: null,
        promotion: {
          occurred: true,
          promotedEntry: oldest ?? null,
          explanation: `Confirmed cancellation released one confirmed seat. The backend atomically promoted the oldest waitlisted entry (${oldest?.displayName ?? 'position 1'}) to confirmed — ORDER BY created_at ASC, id ASC. The DB invariant confirmed_count ≤ capacity is preserved.`,
        },
        errorDetail: null,
        httpStatus: 200,
        isLive: false,
      }
    }

    return {
      outcome: 'cancelled',
      reservation: null,
      promotion: {
        occurred: false,
        promotedEntry: null,
        explanation: 'Confirmed cancellation released one confirmed seat. No waitlisted entries were available for this slot, so no promotion occurred. Confirmed count decremented.',
      },
      errorDetail: null,
      httpStatus: 200,
      isLive: false,
    }
  }

  // ── Live mode ─────────────────────────────────────────────────────────────
  // Requires a concrete reservation UUID — do not guess or fabricate an id.
  if (!reservationId) {
    return {
      outcome: 'error',
      reservation: null,
      promotion: { occurred: false, promotedEntry: null, explanation: '' },
      errorDetail: 'no_reservation_id: live cancel requires a UUID from a successful create response',
      httpStatus: null,
      isLive: true,
    }
  }

  let response
  try {
    response = await apiFetch(`/reservations/${reservationId}/cancel`, {
      method: 'POST',
      // No request body — backend expects none for this endpoint
    })
  } catch (networkError) {
    return {
      outcome: 'error',
      reservation: null,
      promotion: { occurred: false, promotedEntry: null, explanation: '' },
      errorDetail: networkError.message,
      httpStatus: null,
      isLive: true,
    }
  }

  const { status, body } = response

  if (status === 200) {
    // Determine whether promotion may have occurred.
    // The cancel endpoint returns ONLY the cancelled reservation — promoted entry is NOT returned.
    // Conservative: if the original status was confirmed, promotion is 'unknown'.
    const wasConfirmed = currentStatus === 'confirmed'
    const alreadyCancelled = currentStatus === 'cancelled'

    const promotionOccurred = wasConfirmed ? 'unknown' : false
    const promotionExplanation = wasConfirmed
      ? 'If a waitlisted reservation was available, the backend may have promoted the oldest waitlisted entry atomically. The current API returns only the cancelled reservation — promoted reservation lookup requires GET /reservations/{id} which does not yet exist.'
      : 'Waitlisted cancellation does not trigger promotion. Waitlisted entries never held confirmed capacity.'

    return {
      outcome: alreadyCancelled ? 'already_cancelled' : 'cancelled',
      reservation: body,
      promotion: {
        occurred: promotionOccurred,
        promotedEntry: null,
        explanation: promotionExplanation,
      },
      errorDetail: null,
      httpStatus: 200,
      isLive: true,
    }
  }

  if (status === 404) {
    return {
      outcome: 'reservation_not_found',
      reservation: null,
      promotion: { occurred: false, promotedEntry: null, explanation: '' },
      errorDetail: 'reservation_not_found',
      httpStatus: 404,
      isLive: true,
    }
  }

  return {
    outcome: 'error',
    reservation: null,
    promotion: { occurred: false, promotedEntry: null, explanation: '' },
    errorDetail: `server_error_${status}`,
    httpStatus: status,
    isLive: true,
  }
}

/**
 * Returns the confirmation scenario detail for the given scenario id.
 * Scenarios: confirmed | waitlisted | slot_full | waitlist_full
 */
export function getConfirmationScenario(scenarioId) {
  assertMockMode()
  return SCENARIO_DETAIL[scenarioId] ?? null
}

/**
 * Returns the mock waitlist queue for the given slot.
 * Only the demo slot (ct-lunch-sat) has a pre-seeded queue.
 */
export function listWaitlistQueue(slotId) {
  assertMockMode()
  if (slotId !== DEMO_SLOT_ID) return []
  return mockWaitlistQueue
}

// Re-export constants so callers do not need to import from two places
export { SCENARIO_OPTIONS, DEMO_SLOT_ID, DEMO_RESTAURANT_ID }
