import { StatusBadge, Button, SectionHeader } from '../ui'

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
      'No seats remain. Either the slot has no waitlist, or waitlist was not enabled. To join the waitlist, select a slot with waitlist availability and enable “Join waitlist if slot is full” before submitting.',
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

export default function ReservationResultPanel({
  result,
  slot,
  restaurant,
  formData,
  liveData = null,
  isLive = false,
  onReset,
}) {
  const config = RESULT_CONFIG[result]
  if (!config) return null

  const eyebrow     = isLive ? LIVE_EYEBROW : MOCK_EYEBROW
  const description = isLive ? config.description : config.mockDescription
  const isReplay    = Boolean(liveData?.isReplay)
  const errorDetail = liveData?.errorDetail ?? null
  const reservation = liveData?.reservation ?? null

  const summaryRows = [
    { label: 'Restaurant', value: restaurant?.name ?? '—' },
    { label: 'Slot',       value: slot?.timeLabel ?? '—' },
    { label: 'Service',    value: slot?.serviceLabel ?? '—' },
    { label: 'Slot state', value: slot?.displayState.replace(/_/g, ' ') ?? '—' },
    { label: 'Waitlist enabled', value: formData.allowWaitlist ? 'Yes' : 'No' },
    { label: 'Outcome',    value: result.replace(/_/g, ' ') },
    // Live only: reservation id
    isLive && reservation?.id && { label: 'Reservation ID', value: reservation.id },
  ]

  return (
    <div style={{ maxWidth: 'var(--form-max-width)', marginInline: 'auto' }}>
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
        <p
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-sm)',
            color: 'var(--color-text-secondary)',
            margin: 0,
          }}
        >
          {isLive ? 'Result for' : 'Simulated result for'}{' '}
          <strong style={{ color: 'var(--color-text-primary)' }}>
            {formData.name.trim() || 'Guest'}
          </strong>{' '}
          &middot; party of {formData.partySize}
        </p>

        <DetailGrid rows={summaryRows} />
      </div>

      {/* Callout: idempotency replay (live only) */}
      {isLive && isReplay && (
        <div
          style={{
            background: 'var(--color-bg-muted)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            padding: 'var(--space-4)',
            marginBottom: 'var(--space-6)',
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
            <strong>Idempotency replay (HTTP 200):</strong> the backend returned the existing
            reservation unchanged. A new record was not created.
          </p>
        </div>
      )}

      {/* Callout: error detail (live only) */}
      {isLive && errorDetail && result === 'error' && (
        <div
          style={{
            background: 'var(--color-bg-muted)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            padding: 'var(--space-4)',
            marginBottom: 'var(--space-6)',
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
            <strong>Error detail:</strong> {errorDetail}
          </p>
        </div>
      )}

      {/* Callout: mock idempotency note (mock only) */}
      {!isLive && (
        <div
          style={{
            background: 'var(--color-bg-muted)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            padding: 'var(--space-4)',
            marginBottom: 'var(--space-8)',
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
            <strong>Mock note:</strong> duplicate submissions would replay the existing
            reservation when the backend API is connected.
          </p>
        </div>
      )}

      <Button variant="ghost" size="md" onClick={onReset} style={{ width: '100%' }}>
        Adjust and try again
      </Button>
    </div>
  )
}
