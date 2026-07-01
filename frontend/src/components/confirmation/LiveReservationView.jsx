/**
 * LiveReservationView — renders a live reservation looked up by public_lookup_token.
 *
 * Handles: loading, not-found, confirmed, waitlisted, cancelled, and post-cancel states.
 * Uses POST /reservation-lookup/{token}/cancel for cancellation.
 * No mock data is shown here — this component is only rendered when a live token is present.
 */
import { useState, useEffect } from 'react'
import { StatusBadge, Button } from '../ui'
import { lookupReservationByToken, cancelReservationByToken } from '../../api/reservations'

function _formatDateTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-US', {
    weekday: 'short',
    month:   'short',
    day:     'numeric',
    hour:    '2-digit',
    minute:  '2-digit',
    hour12:  false,
  })
}

function _statusMessage(status) {
  if (status === 'confirmed')  return 'Your seat is reserved.'
  if (status === 'waitlisted') return "You're on the waitlist. We'll move you up if a seat opens."
  if (status === 'cancelled')  return 'This reservation has been cancelled.'
  return 'Reservation status is unavailable.'
}

function _cancelMessage(previousStatus) {
  if (previousStatus === 'confirmed')
    return 'Your reservation has been cancelled. If another guest is waiting, the next eligible reservation may be moved forward automatically.'
  if (previousStatus === 'waitlisted')
    return 'You have been removed from the waitlist.'
  return 'This reservation has been cancelled.'
}

const LABEL = {
  fontFamily: 'var(--font-ui)',
  fontSize:   'var(--text-xs)',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  color:   'var(--color-text-secondary)',
  margin:  '0 0 2px',
}
const VALUE = {
  fontFamily: 'var(--font-ui)',
  fontSize:   'var(--text-sm)',
  fontWeight: 500,
  color:   'var(--color-text-primary)',
  margin:  0,
}

export default function LiveReservationView({ token }) {
  const [loadState, setLoadState]     = useState('loading')  // loading | found | not_found | error
  const [reservation, setReservation] = useState(null)
  const [isCancelling, setIsCancelling] = useState(false)
  const [cancelNote, setCancelNote]   = useState(null)

  useEffect(() => {
    let cancelled = false
    setLoadState('loading')
    lookupReservationByToken(token)
      .then(({ found, reservation: r }) => {
        if (cancelled) return
        if (found) {
          setReservation(r)
          setLoadState('found')
        } else {
          setLoadState('not_found')
        }
      })
      .catch(() => {
        if (!cancelled) setLoadState('error')
      })
    return () => { cancelled = true }
  }, [token])

  async function handleCancel() {
    if (isCancelling || !reservation) return
    const prevStatus = reservation.status
    setIsCancelling(true)
    try {
      const { cancelled, reservation: updated } = await cancelReservationByToken(token)
      if (cancelled && updated) {
        setReservation(updated)
        setCancelNote(_cancelMessage(prevStatus))
      } else {
        setCancelNote('Cancellation could not be completed. Please try again.')
      }
    } catch {
      setCancelNote('A network error occurred. Please try again.')
    } finally {
      setIsCancelling(false)
    }
  }

  // ── Loading ──────────────────────────────────────────────────────────────
  if (loadState === 'loading') {
    return (
      <div style={{ padding: 'var(--space-10) 0', textAlign: 'center' }}>
        <p style={{ fontFamily: 'var(--font-ui)', color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)', margin: 0 }}>
          Loading your reservation…
        </p>
      </div>
    )
  }

  // ── Not found ────────────────────────────────────────────────────────────
  if (loadState === 'not_found') {
    return (
      <div style={{ padding: 'var(--space-10) 0', maxWidth: '480px' }}>
        <p style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 var(--space-4)', lineHeight: 1.2 }}>
          Reservation not found.
        </p>
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)', lineHeight: 1.65, margin: '0 0 var(--space-8)' }}>
          We could not find this reservation link. It may have expired or the link may be incorrect.
        </p>
        <a href="/" style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-primary)', textDecoration: 'underline' }}>
          Back to home
        </a>
      </div>
    )
  }

  // ── Error ────────────────────────────────────────────────────────────────
  if (loadState === 'error') {
    return (
      <div style={{ padding: 'var(--space-10) 0', maxWidth: '480px' }}>
        <p style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 var(--space-4)', lineHeight: 1.2 }}>
          Unable to load reservation.
        </p>
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)', lineHeight: 1.65, margin: '0 0 var(--space-8)' }}>
          There was a problem loading this reservation. Please check your connection and try again.
        </p>
        <a href="/" style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-primary)', textDecoration: 'underline' }}>
          Back to home
        </a>
      </div>
    )
  }

  // ── Found ────────────────────────────────────────────────────────────────
  const r = reservation
  const isCancelled = r.status === 'cancelled'
  const canCancel   = !isCancelled && !cancelNote

  return (
    <div style={{ maxWidth: '560px' }}>
      {/* Status row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-6)' }}>
        <StatusBadge status={r.status} />
      </div>

      {/* Headline */}
      <p style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 var(--space-3)', lineHeight: 1.2 }}>
        {r.status === 'confirmed'  && 'Reservation confirmed.'}
        {r.status === 'waitlisted' && "You're on the waitlist."}
        {r.status === 'cancelled'  && 'Reservation cancelled.'}
      </p>

      {/* Status description */}
      {!cancelNote && (
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)', lineHeight: 1.65, margin: '0 0 var(--space-8)' }}>
          {_statusMessage(r.status)}
        </p>
      )}

      {/* Cancel result note */}
      {cancelNote && (
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)', lineHeight: 1.65, margin: '0 0 var(--space-8)' }}>
          {cancelNote}
        </p>
      )}

      {/* Reservation details card */}
      <div style={{
        background:    'var(--color-surface)',
        border:        '1px solid var(--color-border)',
        borderRadius:  'var(--card-radius)',
        padding:       'var(--space-5)',
        marginBottom:  'var(--space-8)',
        display:       'flex',
        flexDirection: 'column',
        gap:           'var(--space-4)',
      }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(140px, 100%), 1fr))', gap: 'var(--space-4)' }}>
          <div>
            <p style={LABEL}>Reservation from</p>
            <p style={VALUE}>{_formatDateTime(r.starts_at)}</p>
          </div>
          <div>
            <p style={LABEL}>Until</p>
            <p style={VALUE}>{_formatDateTime(r.ends_at)}</p>
          </div>
          <div>
            <p style={LABEL}>Status</p>
            <p style={VALUE}>{r.status}</p>
          </div>
        </div>
      </div>

      {/* Cancel button */}
      {canCancel && (
        <div style={{ marginBottom: 'var(--space-4)' }}>
          <Button
            variant="danger"
            size="md"
            disabled={isCancelling}
            onClick={handleCancel}
            style={{ width: '100%', opacity: isCancelling ? 0.65 : 1 }}
          >
            {isCancelling ? 'Cancelling…' : 'Cancel reservation'}
          </Button>
          <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', margin: 'var(--space-2) 0 0', textAlign: 'center' }}>
            Cancellation is permanent and cannot be undone.
          </p>
        </div>
      )}

      {/* Back to home */}
      <a href="/" style={{ display: 'block', textAlign: 'center', fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-text-secondary)', textDecoration: 'underline', marginTop: 'var(--space-4)' }}>
        Back to home
      </a>
    </div>
  )
}
