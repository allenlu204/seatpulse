import { apiFetch } from './client'

// Returns raw apiFetch result; caller extracts envelope inline.
export async function createMemberReservation(token, { slotId, idempotencyKey, allowWaitlist }) {
  return apiFetch('/me/reservations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      slot_id: slotId,
      idempotency_key: idempotencyKey ?? null,
      allow_waitlist: Boolean(allowWaitlist),
    }),
  })
}

/**
 * GET /me/reservations[?status=<status>]
 * Envelope: { server_now, items }
 * @param {string} token
 * @param {{ status?: string }} [opts]
 * @returns {{ status, ok, serverNow, items, body }}
 */
export async function listMemberReservations(token, opts = {}) {
  const qs = opts.status ? `?status=${encodeURIComponent(opts.status)}` : ''
  const { status, ok, body } = await apiFetch(`/me/reservations${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return {
    status,
    ok,
    serverNow: body?.server_now ?? null,
    items:     Array.isArray(body?.items) ? body.items : null,
    body,
  }
}

/**
 * POST /me/reservations/{reservationId}/cancel
 * Cancel returns MemberReservationEnvelopeResponse { server_now, reservation }.
 * @returns {{ ok, statusCode, serverNow, reservation, errorCode }}
 */
export async function cancelMemberReservation(token, reservationId) {
  let response
  try {
    response = await apiFetch(`/me/reservations/${reservationId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch (networkError) {
    return { ok: false, statusCode: null, serverNow: null, reservation: null, errorCode: 'NETWORK_ERROR' }
  }
  const { status, body } = response
  if (status === 200) {
    return {
      ok:          true,
      statusCode:  200,
      serverNow:   body?.server_now ?? null,
      reservation: body?.reservation ?? null,
      errorCode:   null,
    }
  }
  if (status === 401) {
    return { ok: false, statusCode: 401, serverNow: null, reservation: null, errorCode: 'UNAUTHORIZED' }
  }
  if (status === 404) {
    return { ok: false, statusCode: 404, serverNow: null, reservation: null, errorCode: 'NOT_FOUND' }
  }
  return { ok: false, statusCode: status, serverNow: null, reservation: null, errorCode: 'SERVER_ERROR' }
}

/**
 * POST /me/reservations/{reservationId}/confirm
 * @returns {{ confirmed, reservation, serverNow, errorCode, errorDetail, statusCode }}
 */
export async function confirmMemberReservation(token, reservationId) {
  let response
  try {
    response = await apiFetch(`/me/reservations/${reservationId}/confirm`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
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

  if (status === 401) {
    return { confirmed: false, reservation: null, serverNow: null, errorCode: 'UNAUTHORIZED', errorDetail: null, statusCode: status }
  }

  return { confirmed: false, reservation: null, serverNow: null, errorCode: null, errorDetail: 'Something went wrong. Please try again.', statusCode: status }
}
