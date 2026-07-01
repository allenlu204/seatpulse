import { useState } from 'react'
import { StatusBadge, Button, SectionHeader } from '../ui'
import { cancelReservation } from '../../api/reservations'

const MOCK_EYEBROW = 'Reservation result'
const LIVE_EYEBROW = 'Reservation result'

const RESULT_CONFIG = {
  confirmed: {
    headline: 'Reservation confirmed.',
    description:
      'Your reservation has been accepted. A seat has been reserved at the selected venue and time.',
    mockDescription:
      'Your reservation has been accepted. A seat has been reserved at the selected venue and time.',
    badgeStatus: 'confirmed',
  },
  waitlisted: {
    headline: 'Added to the waitlist.',
    description:
      'This slot is currently full. Your request has been added to the waitlist — you will be moved up automatically when a confirmed guest cancels.',
    mockDescription:
      'This slot is currently full. Your request has been added to the waitlist — you would be moved up automatically when a confirmed guest cancels.',
    badgeStatus: 'waitlisted',
  },
  slot_full: {
    headline: 'No availability.',
    description:
      'No seats are available for this time.',
    mockDescription:
      'No seats are available. To join the waitlist, select a slot with waitlist availability and enable "Join waitlist if slot is full" before submitting.',
    badgeStatus: 'slot_full',
  },
  waitlist_full: {
    headline: 'No availability.',
    description:
      'The waitlist is full for this time.',
    mockDescription:
      'This slot has reached both its seat capacity and its waitlist limit. No further entries are accepted until a confirmed reservation is cancelled.',
    badgeStatus: 'waitlist_full',
  },
  error: {
    headline: 'Reservation could not be completed.',
    description:
      'Please try again or select a different time.',
    mockDescription:
      'An unexpected error occurred.',
    badgeStatus: null,
  },
}

const LABEL_STYLE = {
  fontFamily: 'var(--font-ui)',
  fontSize: 'var(--text-xs)',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  color: 'var(--color-text-secondary)',
  margin: '0 0 2px',
}
const VALUE_STYLE = {
  fontFamily: 'var(--font-ui)',
  fontSize: 'var(--text-sm)',
  color: 'var(--color-text-primary)',
  margin: 0,
}

function DetailGrid({ rows }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(150px, 100%), 1fr))',
        gap: 'var(--space-4)',
        paddingTop: 'var(--space-4)',
        borderTop: '1px solid var(--color-border)',
      }}
    >
      {rows.filter(Boolean).map(({ label, value }) => (
        <div key={label}>
          <p style={LABEL_STYLE}>{label}</p>
          <p style={VALUE_STYLE}>{value}</p>
        </div>
      ))}
    </div>
  )
}

function MonoCallout({ children }) {
  return (
    <div
      style={{
        background: 'var(--color-bg-muted)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        padding: 'var(--space-4)',
      }}
    >
      <p
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: 'var(--text-xs)',
          color: 'var(--color-text-secondary)',
          margin: 0,
          lineHeight: 1.6,
        }}
      >
        {children}
      </p>
    </div>
  )
}

export default function ReservationResultPanel({
  result,
  slot,
  restaurant,
  formData,
  liveData = null,
  isLive = false,
  onReset,
}) {
  const [cancelResult, setCancelResult]   = useState(null)
  const [isCancelling, setIsCancelling]   = useState(false)

  const config = RESULT_CONFIG[result]
  if (!config) return null

  const eyebrow     = isLive ? LIVE_EYEBROW : MOCK_EYEBROW
  const description = isLive ? config.description : config.mockDescription
  const isReplay    = Boolean(liveData?.isReplay)
  const errorDetail = liveData?.errorDetail ?? null
  const reservation = liveData?.reservation ?? null

  // Cancel is available only for confirmed/waitlisted outcomes that have a reservation
  const canCancel = (result === 'confirmed' || result === 'waitlisted') && !cancelResult
  // In live mode, cancel requires a UUID from a successful create
  const liveUUIDMissing = isLive && !reservation?.id

  async function handleCancel() {
    if (isCancelling || cancelResult) return
    setIsCancelling(true)
    try {
      const res = await cancelReservation({
        reservationId:      reservation?.id,
        currentStatus:      result,
        hasWaitlistEntries: (slot?.waitlistedCount ?? 0) > 0,
      })
      setCancelResult(res)
    } catch (err) {
      setCancelResult({
        outcome: 'error',
        reservation: null,
        promotion: { occurred: false, promotedEntry: null, explanation: 'An unexpected error occurred during cancellation.' },
        errorDetail: err.message,
        httpStatus: null,
        isLive,
      })
    } finally {
      setIsCancelling(false)
    }
  }

  const summaryRows = [
    { label: 'Restaurant',       value: restaurant?.name ?? '—' },
    { label: 'Slot',             value: slot?.timeLabel ?? '—' },
    { label: 'Service',          value: slot?.serviceLabel ?? '—' },
    slot?.displayState && slot.displayState !== 'live_unknown' && { label: 'Slot state', value: slot.displayState.replace(/_/g, ' ') },
    { label: 'Waitlist enabled', value: formData.allowWaitlist ? 'Yes' : 'No' },
    { label: 'Outcome',          value: result.replace(/_/g, ' ') },
    isLive && reservation?.id && { label: 'Reservation ID', value: reservation.id },
  ]

  return (
    <div style={{ maxWidth: 'var(--form-max-width)', marginInline: 'auto' }}>
      {/* Status badge */}
      {config.badgeStatus && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
          <StatusBadge status={config.badgeStatus} />
        </div>
      )}

      <SectionHeader
        eyebrow={eyebrow}
        title={config.headline}
        description={description}
        style={{ marginBottom: 'var(--space-8)' }}
      />

      {/* Result summary card */}
      <div
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--card-radius)',
          padding: 'var(--space-6)',
          marginBottom: 'var(--space-6)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-4)',
        }}
      >
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', margin: 0 }}>
          Reservation for{' '}
          <strong style={{ color: 'var(--color-text-primary)' }}>
            {formData.name.trim() || 'Guest'}
          </strong>{' '}
          &middot; party of {formData.partySize}
        </p>
        <DetailGrid rows={summaryRows} />
      </div>

      {/* Existing-reservation notice — live only */}
      {isLive && isReplay && (
        <div style={{ marginBottom: 'var(--space-6)' }}>
          <MonoCallout>
            We found your existing reservation and kept the original details. No duplicate was created.
          </MonoCallout>
        </div>
      )}

      {/* Error message — live only */}
      {isLive && errorDetail && result === 'error' && (
        <p style={{
          fontFamily: 'var(--font-ui)',
          fontSize: 'var(--text-sm)',
          color: 'var(--color-text-secondary)',
          lineHeight: 1.65,
          margin: '0 0 var(--space-6)',
        }}>
          {errorDetail}
        </p>
      )}


      {/* ── Cancel management ─────────────────────────────────────────── */}
      {canCancel && (
        <div
          style={{
            borderTop: '1px solid var(--color-border)',
            paddingTop: 'var(--space-6)',
            marginBottom: 'var(--space-6)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-4)',
          }}
        >
          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: 'var(--color-text-secondary)',
              margin: 0,
            }}
          >
            Manage this reservation
          </p>

          {isLive && liveUUIDMissing && (
            <MonoCallout>
              Live cancellation requires a reservation ID from a successful booking. No ID is available for this reservation.
            </MonoCallout>
          )}

          <Button
            variant="danger"
            size="md"
            disabled={isCancelling || (isLive && liveUUIDMissing)}
            onClick={handleCancel}
            style={{ width: '100%', opacity: (isCancelling || (isLive && liveUUIDMissing)) ? 0.65 : 1 }}
          >
            {isCancelling ? 'Cancelling…' : 'Cancel reservation'}
          </Button>

          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-xs)',
              color: 'var(--color-text-secondary)',
              margin: 0,
              lineHeight: 1.5,
            }}
          >
            Cancellation is permanent and cannot be undone.
          </p>
        </div>
      )}

      {/* ── Cancel result ─────────────────────────────────────────────── */}
      {cancelResult && (
        <div
          style={{
            borderTop: '1px solid var(--color-border)',
            paddingTop: 'var(--space-6)',
            marginBottom: 'var(--space-6)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-4)',
          }}
        >
          {/* Badge row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
            <StatusBadge status="cancelled" />
            {cancelResult.outcome === 'already_cancelled' && (
              <span
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                (already cancelled)
              </span>
            )}
          </div>

          {/* Headline */}
          <p
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'var(--text-xl)',
              fontWeight: 700,
              color: 'var(--color-text-primary)',
              margin: 0,
              lineHeight: 1.2,
            }}
          >
            {cancelResult.outcome === 'reservation_not_found'
              ? 'Reservation not found.'
              : cancelResult.outcome === 'error'
                ? 'Cancellation failed.'
                : 'Reservation cancelled.'}
          </p>

          {/* Promotion / no-promotion explanation */}
          {cancelResult.promotion.explanation && (
            <div
              style={{
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--card-radius)',
                padding: 'var(--space-4) var(--space-5)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-3)',
              }}
            >
              {/* Promotion label */}
              <p
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--color-text-secondary)',
                  margin: 0,
                }}
              >
                {cancelResult.promotion.occurred === true
                  ? 'Waitlist update'
                  : 'Cancellation complete'}
              </p>

              <p
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-sm)',
                  color: 'var(--color-text-secondary)',
                  lineHeight: 1.65,
                  margin: 0,
                }}
              >
                {cancelResult.promotion.explanation}
              </p>

              {/* Promoted entry detail (mock only, when known) */}
              {cancelResult.promotion.occurred === true && cancelResult.promotion.promotedEntry && (
                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-xs)',
                    color: 'var(--color-text-secondary)',
                    margin: 0,
                  }}
                >
                  {cancelResult.promotion.promotedEntry.displayName} has been moved up from the waitlist.
                </p>
              )}

            </div>
          )}

          {/* Live reservation ID if returned */}
          {cancelResult.isLive && cancelResult.reservation?.id && (
            <MonoCallout>
              <strong>Cancelled reservation ID:</strong> {cancelResult.reservation.id}
            </MonoCallout>
          )}

          {/* Error detail */}
          {cancelResult.outcome === 'error' && cancelResult.errorDetail && (
            <MonoCallout>
              <strong>Error detail:</strong> {cancelResult.errorDetail}
            </MonoCallout>
          )}
        </div>
      )}

      {/* View reservation link — live mode only, when token is available */}
      {isLive && liveData?.publicLookupToken && (result === 'confirmed' || result === 'waitlisted') && !cancelResult && (
        <a
          href={`/confirmation?token=${encodeURIComponent(liveData.publicLookupToken)}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            height: 'var(--button-height)',
            padding: '0 var(--space-6)',
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-base)',
            fontWeight: 600,
            color: 'var(--color-surface)',
            background: 'var(--color-primary)',
            border: 'none',
            borderRadius: 'var(--radius-md)',
            textDecoration: 'none',
            boxSizing: 'border-box',
            marginBottom: 'var(--space-3)',
          }}
        >
          Review reservation
        </a>
      )}

      <Button variant="ghost" size="md" onClick={onReset} style={{ width: '100%' }}>
        Adjust and try again
      </Button>
    </div>
  )
}
