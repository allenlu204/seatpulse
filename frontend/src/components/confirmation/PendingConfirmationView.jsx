/**
 * PendingConfirmationView
 *
 * Handles both guest and member pending-confirmation flows.
 *
 * Guest  (mode='guest'):  fetch via public_lookup_token
 * Member (mode='member'): fetch via member reservation list (no single-GET endpoint)
 *
 * Recalibrates server offset on: mount, window focus, visibilitychange → visible.
 * Countdown: server_now calibrated via CountdownTimer.
 * Confirm:   POST /me/reservations/{id}/confirm (member)
 *            POST /reservation-lookup/{token}/confirm (guest)
 * Cancel:    POST /me/reservations/{id}/cancel  (member, legacy ID path)
 *            POST /reservation-lookup/{token}/cancel (guest)
 *
 * Member refresh limitation: uses listMemberReservations to locate the reservation
 * by ID. No single-reservation GET endpoint is available on this branch.
 */
import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import {
  lookupReservationByToken,
  cancelReservationByToken,
  confirmGuestReservation,
} from '../../api/reservations'
import {
  listMemberReservations,
  cancelMemberReservation,
  confirmMemberReservation,
} from '../../api/memberReservations'
import { StatusBadge, Button } from '../ui'
import CountdownTimer from './CountdownTimer'

function _fmt(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-US', {
    timeZone: 'Asia/Taipei',
    weekday:  'short',
    month:    'short',
    day:      'numeric',
    hour:     '2-digit',
    minute:   '2-digit',
    hour12:   false,
  })
}

function _confirmErrorMsg(errorCode) {
  if (errorCode === 'RESERVATION_EXPIRED')         return '等候逾時，請再次建立訂單。'
  if (errorCode === 'RESERVATION_NOT_CONFIRMABLE') return 'This reservation cannot be confirmed at this time. Please contact support.'
  return 'Could not confirm the reservation. Please try again.'
}

const LABEL_S = {
  fontFamily:    'var(--font-ui)',
  fontSize:      'var(--text-xs)',
  fontWeight:    600,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  color:         'var(--color-text-secondary)',
  margin:        '0 0 2px',
}

const VALUE_S = {
  fontFamily: 'var(--font-ui)',
  fontSize:   'var(--text-sm)',
  fontWeight: 500,
  color:      'var(--color-text-primary)',
  margin:     0,
}

export default function PendingConfirmationView({
  mode,
  token,
  reservationId,
  initialReservation = null,
  initialServerNow   = null,
}) {
  const navigate = useNavigate()
  const { token: authToken, handleUnauthorized } = useAuth()

  const [loadState,    setLoadState]    = useState(initialReservation ? 'found' : 'loading')
  const [reservation,  setReservation]  = useState(initialReservation)
  const [serverNow,    setServerNow]    = useState(initialServerNow)
  const [isExpired,    setIsExpired]    = useState(false)
  const [isConfirming, setIsConfirming] = useState(false)
  const [confirmError, setConfirmError] = useState(null)
  const [isCancelling, setIsCancelling] = useState(false)
  const [cancelNote,   setCancelNote]   = useState(null)
  const fetchingRef = useRef(false)

  const fetchData = useCallback(async () => {
    if (fetchingRef.current) return
    fetchingRef.current = true
    try {
      if (mode === 'guest') {
        const res = await lookupReservationByToken(token)
        if (res.found && res.reservation) {
          setReservation(res.reservation)
          setServerNow(res.serverNow)
          setLoadState('found')
        } else {
          setLoadState(res.statusCode === 404 ? 'not_found' : 'error')
        }
      } else {
        if (!authToken) { setLoadState('error'); return }
        const res = await listMemberReservations(authToken, { status: 'pending_confirmation' })
        if (res.status === 401) {
          handleUnauthorized()
          navigate('/login', { replace: true })
          return
        }
        if (res.status === 200 && Array.isArray(res.items)) {
          const match = res.items.find((r) => String(r.id) === String(reservationId))
          if (match) {
            setReservation(match)
            setServerNow(res.serverNow)
            setLoadState('found')
          } else {
            // No matching pending_confirmation reservation — stay on the page
            // and show an in-place empty state instead of redirecting away.
            setLoadState('no_pending')
          }
        } else {
          setLoadState('error')
        }
      }
    } catch {
      setLoadState((s) => (s === 'found' ? s : 'error'))
    } finally {
      fetchingRef.current = false
    }
  }, [mode, token, authToken, reservationId, handleUnauthorized, navigate])

  // Initial fetch when no bootstrap data was supplied
  useEffect(() => {
    if (loadState === 'loading') fetchData()
  }, [loadState, fetchData])

  // Recalibrate on window focus and document visibility
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === 'visible') fetchData()
    }
    function onFocus() { fetchData() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onFocus)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onFocus)
    }
  }, [fetchData])

  async function handleConfirm() {
    if (isConfirming || isExpired) return
    setIsConfirming(true)
    setConfirmError(null)
    try {
      const res = mode === 'guest'
        ? await confirmGuestReservation(token)
        : await confirmMemberReservation(authToken, reservationId)

      if (mode === 'member' && res.statusCode === 401) {
        handleUnauthorized()
        navigate('/login', { replace: true })
        return
      }

      // Treat already-confirmed replay as success
      if (res.confirmed || res.reservation?.status === 'confirmed') {
        if (mode === 'member') {
          navigate('/account/reservations', { replace: true })
        } else {
          navigate(`/thanks?token=${encodeURIComponent(token)}`, { replace: true })
        }
        return
      }

      setConfirmError(_confirmErrorMsg(res.errorCode))
    } catch {
      setConfirmError('Could not confirm the reservation. Please try again.')
    } finally {
      setIsConfirming(false)
    }
  }

  async function handleCancel() {
    if (isCancelling || !reservation) return
    setIsCancelling(true)
    try {
      if (mode === 'guest') {
        const res = await cancelReservationByToken(token)
        if (res.cancelled) {
          setReservation((r) => ({ ...r, status: 'cancelled' }))
          setCancelNote('Your reservation has been cancelled.')
        } else {
          setCancelNote('Cancellation could not be completed. Please try again.')
        }
      } else {
        const res = await cancelMemberReservation(authToken, reservation.id)
        if (res.errorCode === 'UNAUTHORIZED') {
          handleUnauthorized()
          navigate('/login', { replace: true })
          return
        }
        if (res.ok) {
          setReservation((r) => ({ ...r, status: 'cancelled' }))
          setCancelNote('Your reservation has been cancelled.')
        } else {
          setCancelNote('Cancellation could not be completed. Please try again.')
        }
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

  // ── Not found (guest: invalid/unavailable token) ───────────────────────────
  // Stays on the page — never auto-redirects, per the locked Confirmation spec.
  if (loadState === 'not_found') {
    return (
      <div style={{ padding: 'var(--space-10) 0', maxWidth: '480px' }}>
        <p style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 var(--space-4)', lineHeight: 1.2 }}>
          找不到這筆訂位
        </p>
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)', lineHeight: 1.65, margin: '0 0 var(--space-8)' }}>
          這筆訂位可能已過期，或連結不正確。請確認連結是否正確，或重新建立訂位。
        </p>
        <a href="/" style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-primary)', textDecoration: 'underline' }}>
          回首頁
        </a>
      </div>
    )
  }

  // ── No pending reservation (member: ?id= did not match any pending row) ────
  // Stays on the page — never auto-redirects, per the locked Confirmation spec.
  if (loadState === 'no_pending') {
    return (
      <div style={{ padding: 'var(--space-10) 0', maxWidth: '480px' }}>
        <p style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 var(--space-4)', lineHeight: 1.2 }}>
          目前沒有待確認訂位
        </p>
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)', lineHeight: 1.65, margin: '0 0 var(--space-8)' }}>
          找不到這筆待確認的訂位，可能已確認、取消或連結已失效。
        </p>
        <a href="/account/reservations" style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-primary)', textDecoration: 'underline' }}>
          前往我的訂位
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
  const r            = reservation
  const isPending    = r.status === 'pending_confirmation'
  const isConfirmed  = r.status === 'confirmed'
  const isCancelled  = r.status === 'cancelled'
  const isWaitlisted = r.status === 'waitlisted'

  const showCountdown    = isPending && !isExpired && Boolean(r.expires_at) && Boolean(serverNow)
  const showExpiredMsg   = isPending && isExpired
  // Confirm stays visible (disabled) through expiry — see the button below.
  const showConfirmActions = isPending

  return (
    <div style={{ maxWidth: '560px' }}>
      {/* Status badge */}
      <div style={{ marginBottom: 'var(--space-4)' }}>
        <StatusBadge status={showExpiredMsg ? 'cancelled' : r.status} />
      </div>

      {/* Headline */}
      <p style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 var(--space-3)', lineHeight: 1.2 }}>
        {isPending && !isExpired && 'Please confirm your reservation.'}
        {showExpiredMsg    && 'Confirmation window has closed.'}
        {isConfirmed       && 'Reservation confirmed.'}
        {isCancelled       && 'Reservation cancelled.'}
        {isWaitlisted      && "You're on the waitlist."}
      </p>

      {/* Countdown */}
      {showCountdown && (
        <div style={{ marginBottom: 'var(--space-5)' }}>
          <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-xs)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-secondary)', margin: '0 0 var(--space-2)' }}>
            Time remaining
          </p>
          <CountdownTimer
            serverNow={serverNow}
            expiresAt={r.expires_at}
            onExpire={() => setIsExpired(true)}
          />
        </div>
      )}

      {/* Expired message (spec-required Chinese text) */}
      {showExpiredMsg && (
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', color: 'var(--color-danger)', lineHeight: 1.65, margin: '0 0 var(--space-6)' }}>
          等候逾時，請再次建立訂單。
        </p>
      )}

      {/* Status descriptions (non-pending) */}
      {isConfirmed && (
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)', lineHeight: 1.65, margin: '0 0 var(--space-6)' }}>
          Your seat is reserved.
        </p>
      )}
      {isCancelled && (
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)', lineHeight: 1.65, margin: '0 0 var(--space-6)' }}>
          {cancelNote ?? 'This reservation has been cancelled.'}
        </p>
      )}
      {isWaitlisted && (
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)', lineHeight: 1.65, margin: '0 0 var(--space-6)' }}>
          {"You're on the waitlist. We'll move you up if a seat opens."}
        </p>
      )}

      {/* Reservation details card */}
      <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--card-radius)', padding: 'var(--space-5)', marginBottom: 'var(--space-6)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(140px, 100%), 1fr))', gap: 'var(--space-4)' }}>
        <div>
          <p style={LABEL_S}>From</p>
          <p style={VALUE_S}>{_fmt(r.starts_at)}</p>
        </div>
        <div>
          <p style={LABEL_S}>Until</p>
          <p style={VALUE_S}>{_fmt(r.ends_at)}</p>
        </div>
        {isPending && r.expires_at && (
          <div>
            <p style={LABEL_S}>Confirm before</p>
            <p style={VALUE_S}>{_fmt(r.expires_at)}</p>
          </div>
        )}
        <div>
          <p style={LABEL_S}>Status</p>
          <p style={VALUE_S}>{r.status}</p>
        </div>
      </div>

      {/* Cancel attempt note (pending path, failure case) */}
      {isPending && cancelNote && (
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-danger)', lineHeight: 1.65, margin: '0 0 var(--space-4)' }}>
          {cancelNote}
        </p>
      )}

      {/* Confirm error */}
      {confirmError && (
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-danger)', lineHeight: 1.65, margin: '0 0 var(--space-4)' }}>
          {confirmError}
        </p>
      )}

      {/* Confirm + Cancel actions (pending). Confirm stays visible but disabled
          once expired; Cancel preserves its prior expired-hidden behavior. */}
      {showConfirmActions && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
          <Button
            variant="primary"
            size="lg"
            disabled={isConfirming || isExpired}
            onClick={handleConfirm}
            style={{ width: '100%', opacity: (isConfirming || isExpired) ? 0.65 : 1 }}
          >
            {isConfirming ? 'Confirming…' : 'Confirm reservation'}
          </Button>
          {!isExpired && (
            <Button
              variant="ghost"
              size="md"
              disabled={isCancelling}
              onClick={handleCancel}
              style={{ width: '100%', opacity: isCancelling ? 0.65 : 1 }}
            >
              {isCancelling ? 'Cancelling…' : 'Cancel this reservation'}
            </Button>
          )}
        </div>
      )}

      {/* Back to home */}
      <a href="/" style={{ display: 'block', textAlign: 'center', fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-text-secondary)', textDecoration: 'underline', marginTop: 'var(--space-4)' }}>
        Back to home
      </a>
    </div>
  )
}
