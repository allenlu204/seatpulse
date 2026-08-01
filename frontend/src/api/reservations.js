/**
 * Reservation adapter.
 *
 * createReservation(input)
 *   Mock mode: simulates outcome from slot.displayState.
 *   Live mode: POST /reservations. Returns publicLookupToken for confirmation routing.
 *
 * lookupReservationByToken(token)
 *   Live mode: GET /reservation-lookup/{token}
 *   Returns { found, reservation, errorDetail, statusCode }
 *
 * cancelReservationByToken(token)
 *   Live mode: POST /reservation-lookup/{token}/cancel
 *   Returns { cancelled, reservation, errorDetail, statusCode }
 *
 * cancelReservation(input)
 *   Legacy: uses POST /reservations/{id}/cancel (still works; used by Reservation result panel).
 *   Mock mode: simulates cancel outcome.
 *
 * Status semantics:
 *   confirmed, waitlisted, cancelled — persisted reservation statuses
 *   slot_full, waitlist_full         — API creation outcome codes (not persisted statuses)
 *   Idempotency replay is signaled by HTTP 200 vs 201, never shown as a status field.
 */

import { API_MODE, assertMockMode, apiFetch } from './client'
import { SCENARIO_DETAIL, SCENARIO_OPTIONS }   from '../data/mockConfirmation'
import {
  mockWaitlistQueue,
  DEMO_SLOT_ID,
  DEMO_RESTAURANT_ID,
}                                              from '../data/mockWaitlistQueue'

// ── Guest customer UUID ────────────────────────────────────────────────────
// Stable per browser session; makes duplicate-active checks meaningful
// without adding login/auth. Never shown as a product-facing feature.

function _getOrCreateGuestCustomerId() {
  const KEY = 'seatpulse_guest_customer_id'
  let id = sessionStorage.getItem(KEY)
  if (!id) {
    id = crypto.randomUUID()
    sessionStorage.setItem(KEY, id)
  }
  return id
}

// ── Simulation (mock mode only) ────────────────────────────────────────────

export function simulateReservationOutcome(slot, allowWaitlist) {
  if (slot.displayState === 'available')        return 'confirmed'
  if (slot.displayState === 'full_no_waitlist') return 'slot_full'
  if (slot.displayState === 'waitlist_full')    return 'waitlist_full'
  return allowWaitlist ? 'waitlisted' : 'slot_full'
}

// ── createReservation ──────────────────────────────────────────────────────

/**
 * @param {{
 *   slot:         object,
 *   slotId:       string,
 *   allowWaitlist: boolean,
 * }} input
 * @returns {Promise<{
 *   outcome:          'confirmed'|'waitlisted'|'slot_full'|'waitlist_full'|'error',
 *   reservation:      object | null,
 *   publicLookupToken: string | null,
 *   isReplay:         boolean,
 *   errorDetail:      string | null,
 *   statusCode:       number | null,
 * }>}
 */
export async function createReservation(input) {
  // ── Mock mode ────────────────────────────────────────────────────────────
  if (API_MODE === 'mock') {
    const outcome = simulateReservationOutcome(input.slot, input.allowWaitlist)
    return {
      outcome,
      reservation:       null,
      publicLookupToken: null,
      isReplay:          false,
      errorDetail:       null,
      statusCode:        null,
    }
  }

  // ── Live mode ─────────────────────────────────────────────────────────────
  const requestBody = {
    slot_id:         input.slotId ?? input.slot?.id,
    customer_id:     _getOrCreateGuestCustomerId(),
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
      outcome: 'error', reservation: null, publicLookupToken: null,
      isReplay: false, errorDetail: networkError.message, statusCode: null,
    }
  }

  const { status, body } = response

  if (status === 201 || status === 200) {
    // Envelope: { server_now, reservation }
    const envReservation = body?.reservation ?? null
    const serverNow = body?.server_now ?? null
    return {
      outcome:           envReservation?.status ?? 'error',
      serverNow,
      reservation:       envReservation,
      publicLookupToken: envReservation?.public_lookup_token ?? null,
      isReplay:          status === 200,
      errorDetail:       null,
      statusCode:        status,
    }
  }

  if (status === 409) {
    const detail = body?.detail ?? 'conflict'
    if (detail === 'slot_full') {
      return { outcome: 'slot_full', reservation: null, publicLookupToken: null, isReplay: false, errorDetail: null, statusCode: status }
    }
    if (detail === 'waitlist_full') {
      return { outcome: 'waitlist_full', reservation: null, publicLookupToken: null, isReplay: false, errorDetail: null, statusCode: status }
    }
    if (detail === 'duplicate_active_reservation') {
      return { outcome: 'error', reservation: null, publicLookupToken: null, isReplay: false, errorDetail: 'You already have an active reservation for this time.', statusCode: status }
    }
    if (detail === 'idempotency_key_conflict') {
      return { outcome: 'error', reservation: null, publicLookupToken: null, isReplay: false, errorDetail: 'This request could not be matched to the selected time. Please try again.', statusCode: status }
    }
    return { outcome: 'error', reservation: null, publicLookupToken: null, isReplay: false, errorDetail: 'A conflict prevented this reservation. Please try again.', statusCode: status }
  }

  if (status === 404) {
    return { outcome: 'error', reservation: null, publicLookupToken: null, isReplay: false, errorDetail: 'This reservation time is no longer available.', statusCode: status }
  }

  if (status === 422) {
    return { outcome: 'error', reservation: null, publicLookupToken: null, isReplay: false, errorDetail: 'Please review your reservation details.', statusCode: status }
  }

  return { outcome: 'error', reservation: null, publicLookupToken: null, isReplay: false, errorDetail: 'Something went wrong. Please try again.', statusCode: status }
}

// ── Token-based lookup ─────────────────────────────────────────────────────

/**
 * @param {string} publicLookupToken
 * @returns {Promise<{
 *   found:       boolean,
 *   reservation: object | null,
 *   errorDetail: string | null,
 *   statusCode:  number | null,
 * }>}
 */
export async function lookupReservationByToken(publicLookupToken) {
  let response
  try {
    response = await apiFetch(`/reservation-lookup/${encodeURIComponent(publicLookupToken)}`)
  } catch (networkError) {
    return { found: false, reservation: null, errorDetail: networkError.message, statusCode: null }
  }

  const { status, body } = response

  if (status === 200) {
    // Envelope: { server_now, reservation }
    const envReservation = body?.reservation ?? null
    const serverNow = body?.server_now ?? null
    return { found: Boolean(envReservation), serverNow, reservation: envReservation, errorDetail: null, statusCode: 200 }
  }
  if (status === 404) {
    return { found: false, serverNow: null, reservation: null, errorDetail: 'not_found', statusCode: 404 }
  }
  return { found: false, serverNow: null, reservation: null, errorDetail: `server_error_${status}`, statusCode: status }
}

// ── Token-based cancel ─────────────────────────────────────────────────────

/**
 * @param {string} publicLookupToken
 * @returns {Promise<{
 *   cancelled:   boolean,
 *   reservation: object | null,
 *   errorDetail: string | null,
 *   statusCode:  number | null,
 * }>}
 */
export async function cancelReservationByToken(publicLookupToken) {
  let response
  try {
    response = await apiFetch(
      `/reservation-lookup/${encodeURIComponent(publicLookupToken)}/cancel`,
      { method: 'POST' }
    )
  } catch (networkError) {
    return { cancelled: false, reservation: null, errorDetail: networkError.message, statusCode: null }
  }

  const { status, body } = response

  if (status === 200) {
    // Envelope where present; fallback to flat for legacy paths
    const envReservation = body?.reservation ?? body
    const serverNow = body?.server_now ?? null
    return { cancelled: true, serverNow, reservation: envReservation, errorDetail: null, statusCode: 200 }
  }
  if (status === 404) {
    return { cancelled: false, serverNow: null, reservation: null, errorDetail: 'not_found', statusCode: 404 }
  }
  return { cancelled: false, serverNow: null, reservation: null, errorDetail: `server_error_${status}`, statusCode: status }
}

// ── Legacy cancel (by reservation ID) ─────────────────────────────────────
// Still used by the Reservation page result panel.

/**
 * @param {{
 *   reservationId: string,
 *   currentStatus?: 'confirmed' | 'waitlisted' | 'cancelled',
 *   hasWaitlistEntries?: boolean,
 * }} input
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
          explanation: 'This reservation was already cancelled.',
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
          explanation: 'You have been removed from the waitlist.',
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
          explanation: oldest
            ? `Your reservation has been cancelled. ${oldest.displayName} has been moved up from the waitlist.`
            : 'Your reservation has been cancelled. The next guest on the waitlist has been moved up automatically.',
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
        explanation: 'Your reservation has been cancelled.',
      },
      errorDetail: null,
      httpStatus: 200,
      isLive: false,
    }
  }

  // ── Live mode ─────────────────────────────────────────────────────────────
  if (!reservationId) {
    return {
      outcome: 'error',
      reservation: null,
      promotion: { occurred: false, promotedEntry: null, explanation: '' },
      errorDetail: 'no_reservation_id',
      httpStatus: null,
      isLive: true,
    }
  }

  let response
  try {
    response = await apiFetch(`/reservations/${reservationId}/cancel`, { method: 'POST' })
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
    const wasConfirmed = currentStatus === 'confirmed'
    const alreadyCancelled = currentStatus === 'cancelled'
    return {
      outcome: alreadyCancelled ? 'already_cancelled' : 'cancelled',
      reservation: body,
      promotion: {
        occurred: wasConfirmed ? 'unknown' : false,
        promotedEntry: null,
        explanation: wasConfirmed
          ? 'If another guest is waiting, the next eligible reservation may be moved forward automatically.'
          : 'You have been removed from the waitlist.',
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

// ── Mock-only helpers ──────────────────────────────────────────────────────

export function getConfirmationScenario(scenarioId) {
  assertMockMode()
  return SCENARIO_DETAIL[scenarioId] ?? null
}

export function listWaitlistQueue(slotId) {
  assertMockMode()
  if (slotId !== DEMO_SLOT_ID) return []
  return mockWaitlistQueue
}

export { SCENARIO_OPTIONS, DEMO_SLOT_ID, DEMO_RESTAURANT_ID }

// ── Guest confirm ──────────────────────────────────────────────────────────

/**
 * POST /reservation-lookup/{token}/confirm
 * @returns {{ confirmed, reservation, serverNow, errorCode, errorDetail, statusCode }}
 */
export async function confirmGuestReservation(publicLookupToken) {
  let response
  try {
    response = await apiFetch(
      `/reservation-lookup/${encodeURIComponent(publicLookupToken)}/confirm`,
      { method: 'POST' }
    )
  } catch (networkError) {
    return { confirmed: false, reservation: null, serverNow: null, errorCode: null, errorDetail: networkError.message, statusCode: null }
  }

  const { status, body } = response

  if (status === 200 || status === 201) {
    return {
      confirmed:   true,
      reservation: body?.reservation ?? body,
      serverNow:   body?.server_now ?? null,
      errorCode:   null,
      errorDetail: null,
      statusCode:  status,
    }
  }

  if (status === 409) {
    const errorCode = body?.detail?.error_code ?? null
    return { confirmed: false, reservation: null, serverNow: null, errorCode, errorDetail: null, statusCode: status }
  }

  return { confirmed: false, reservation: null, serverNow: null, errorCode: null, errorDetail: 'Something went wrong. Please try again.', statusCode: status }
}
