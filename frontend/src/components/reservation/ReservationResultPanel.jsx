import { useState } from 'react'
import { StatusBadge, Button, SectionHeader } from '../ui'
import { cancelReservation } from '../../api/reservations'

const MOCK_EYEBROW = 'Simulation result'
const LIVE_EYEBROW = 'Reservation result'

const RESULT_CONFIG = {
  confirmed: {
    headline: 'Reservation confirmed.',
    description:
      'A SELECT … FOR UPDATE slot lock was acquired, the confirmed count checked against capacity, and the record inserted atomically.',
    mockDescription:
      'The mock backend accepted this reservation. In the real system, a SELECT … FOR UPDATE slot lock would be acquired, the confirmed count checked against capacity, and the record inserted atomically.',
    badgeStatus: 'confirmed',
  },
  waitlisted: {
    headline: 'Added to the waitlist.',
    description:
      'The slot was full and waitlist was enabled. Your request joined the FIFO waitlist. The oldest waitlisted entry is promoted automatically when a confirmed reservation is cancelled.',
    mockDescription:
      'The slot was full and waitlist was enabled. In the real system, your request would join the FIFO waitlist. The oldest waitlisted entry is promoted automatically when a confirmed reservation is cancelled.',
    badgeStatus: 'waitlisted',
  },
  slot_full: {
    headline: 'Slot is full.',
    description:
      'No seats remain and waitlist was not enabled. No reservation was created.',
    mockDescription:
      'No seats remain. Either the slot has no waitlist, or waitlist was not enabled. To join the waitlist, select a slot with waitlist availability and enable "Join waitlist if slot is full" before submitting.',
    badgeStatus: 'slot_full',
  },
  waitlist_full: {
    headline: 'Slot and waitlist are both full.',
    description:
      'This slot has reached both its confirmed capacity and its waitlist limit. No reservation was created.',
    mockDescription:
      'This slot has reached both its confirmed capacity and its waitlist limit. No further reservations or waitlist entries are accepted until a confirmed reservation is cancelled and the waitlist position opens.',
    badgeStatus: 'waitlist_full',
  },
  error: {
    headline: 'Submission failed.',
    description:
      'The reservation could not be processed. See the error detail below.',
    mockDescription:
      'Unexpected simulation error.',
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
    { label: 'Slot state',       value: slot?.displayState.replace(/_/g, ' ') ?? '—' },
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
          {isLive ? 'Result for' : 'Simulated result for'}{' '}
          <strong style={{ color: 'var(--color-text-primary)' }}>
            {formData.name.trim() || 'Guest'}
          </strong>{' '}
          &middot; party of {formData.partySize}
        </p>
        <DetailGrid rows={summaryRows} />
      </div>

      {/* Idempotency replay callout — live only */}
      {isLive && isReplay && (
        <div style={{ marginBottom: 'var(--space-6)' }}>
          <MonoCallout>
            <strong>Idempotency replay (HTTP 200):</strong> the backend returned the existing
            reservation unchanged. A new record was not created.
          </MonoCallout>
        </div>
      )}

      {/* Error detail callout — live only */}
      {isLive && errorDetail && result === 'error' && (
        <div style={{ marginBottom: 'var(--space-6)' }}>
          <MonoCallout>
            <strong>Error detail:</strong> {errorDetail}
          </MonoCallout>
        </div>
      )}

      {/* Mock idempotency note — mock only */}
      {!isLive && (
        <div style={{ marginBottom: 'var(--space-6)' }}>
          <MonoCallout>
            <strong>Mock note:</strong> duplicate submissions would replay the existing
            reservation when the backend API is connected.
          </MonoCallout>
        </div>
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
              Live cancel requires a reservation UUID from a successful create response. No UUID
              was returned — mock slot IDs are not valid backend UUIDs (known gap; see apiContractNotes.js).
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
            {isLive
              ? 'Calls POST /reservations/{id}/cancel · no request body · returns cancelled record only.'
              : 'Mock cancel — simulates backend cancellation semantics. No API call is made.'}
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
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                (already cancelled — idempotent)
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
                  ? 'Waitlist promotion — confirmed'
                  : cancelResult.promotion.occurred === 'unknown'
                    ? 'Waitlist promotion — status unknown'
                    : 'Waitlist promotion — not triggered'}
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
                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 'var(--text-xs)',
                    color: 'var(--color-text-secondary)',
                    background: 'var(--color-bg-muted)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: 'var(--space-2) var(--space-3)',
                  }}
                >
                  Promoted: {cancelResult.promotion.promotedEntry.displayName} (position {cancelResult.promotion.promotedEntry.position})
                  &rarr; status: confirmed
                </div>
              )}

              {/* Invariant note */}
              <p
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-text-secondary)',
                  margin: 0,
                }}
              >
                DB invariant: confirmed_count &#x2264; capacity
              </p>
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

      <Button variant="ghost" size="md" onClick={onReset} style={{ width: '100%' }}>
        Adjust and try again
      </Button>
    </div>
  )
}
