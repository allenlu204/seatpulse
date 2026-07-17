import { apiFetch } from './client'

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

export async function listMemberReservations(token) {
  return apiFetch('/me/reservations', {
    headers: { Authorization: `Bearer ${token}` },
  })
}

export async function cancelMemberReservation(token, reservationId) {
  return apiFetch(`/me/reservations/${reservationId}/cancel`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  })
}
