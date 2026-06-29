import { SectionHeader, StatusBadge } from '../ui'

const SCENARIOS = [
  {
    id: 'cancel-confirmed',
    title: 'Cancel a confirmed reservation',
    beforeBadge: 'confirmed',
    afterBadge: 'cancelled',
    points: [
      'Confirmed count for the slot decrements.',
      'If a waitlisted entry exists, the oldest is promoted to confirmed atomically — ORDER BY created_at ASC, id ASC.',
      'Promotion happens inside the same transaction as the cancellation.',
      'Cancel endpoint returns only the cancelled reservation; the promoted entry is not returned by the current API.',
    ],
    invariantNote: 'DB invariant confirmed_count ≤ capacity is preserved.',
    httpNote: 'POST /reservations/{id}/cancel → HTTP 200',
    accentColor: 'var(--confirmation-sage)',
  },
  {
    id: 'cancel-waitlisted',
    title: 'Cancel a waitlisted reservation',
    beforeBadge: 'waitlisted',
    afterBadge: 'cancelled',
    points: [
      'Waitlisted entries never held confirmed capacity — cancelling one does not release a confirmed seat.',
      'No promotion is triggered. The remaining waitlisted entries stay in their FIFO positions unchanged.',
      'Confirmed count for the slot is unchanged.',
    ],
    invariantNote: 'DB invariant confirmed_count ≤ capacity is preserved (confirmed count was not affected).',
    httpNote: 'POST /reservations/{id}/cancel → HTTP 200',
    accentColor: 'var(--color-warning)',
  },
]

const labelStyle = {
  fontFamily: 'var(--font-ui)',
  fontSize: 'var(--text-xs)',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  color: 'var(--color-text-secondary)',
  margin: '0 0 var(--space-2)',
}

export default function CancellationScenariosCard() {
  return (
    <section
      style={{
        background: 'var(--color-bg-muted)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
        borderTop: '1px solid var(--color-border)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="Cancellation semantics"
          title="What happens when a reservation is cancelled?"
          description="Confirmed and waitlisted cancellations behave differently. The distinction matters for capacity accounting and the FIFO promotion trigger."
          style={{ marginBottom: 'var(--space-10)' }}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))',
            gap: 'var(--space-6)',
            maxWidth: '860px',
          }}
        >
          {SCENARIOS.map((s) => (
            <div
              key={s.id}
              style={{
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderTop: `3px solid ${s.accentColor}`,
                borderRadius: 'var(--card-radius)',
                padding: 'var(--card-padding)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-4)',
              }}
            >
              {/* Status transition */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
                <StatusBadge status={s.beforeBadge} />
                <span style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                  &rarr;
                </span>
                <StatusBadge status={s.afterBadge} />
              </div>

              {/* Title */}
              <h3
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'var(--text-base)',
                  fontWeight: 700,
                  color: 'var(--color-text-primary)',
                  margin: 0,
                  lineHeight: 1.3,
                }}
              >
                {s.title}
              </h3>

              {/* Points */}
              <ul
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-sm)',
                  color: 'var(--color-text-secondary)',
                  lineHeight: 1.6,
                  margin: 0,
                  paddingLeft: 'var(--space-5)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-2)',
                  flex: 1,
                }}
              >
                {s.points.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>

              {/* Invariant note */}
              <p
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-text-secondary)',
                  margin: 0,
                  lineHeight: 1.5,
                  borderTop: '1px solid var(--color-border)',
                  paddingTop: 'var(--space-3)',
                }}
              >
                {s.invariantNote}
              </p>

              {/* HTTP note */}
              <span
                style={{
                  display: 'inline-block',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '11px',
                  color: 'var(--color-text-secondary)',
                  background: 'var(--color-bg-muted)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '3px var(--space-2)',
                  alignSelf: 'flex-start',
                }}
              >
                {s.httpNote}
              </span>
            </div>
          ))}
        </div>

        {/* Common note */}
        <div
          style={{
            maxWidth: '860px',
            marginTop: 'var(--space-6)',
            padding: 'var(--space-4)',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderLeft: '3px solid var(--confirmation-sage)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <p style={labelStyle}>Shared cancel behavior</p>
          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-sm)',
              color: 'var(--color-text-secondary)',
              lineHeight: 1.65,
              margin: 0,
            }}
          >
            Cancelling an already-cancelled reservation is idempotent — the backend returns HTTP 200
            with the unchanged cancelled record. Waitlisted entries are never counted toward
            confirmed capacity at any point, so cancelling a confirmed reservation is the only
            action that can trigger FIFO promotion.
          </p>
        </div>

        <p
          style={{
            maxWidth: '860px',
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-xs)',
            color: 'var(--color-text-secondary)',
            margin: 'var(--space-5) 0 0',
            lineHeight: 1.5,
            opacity: 0.75,
          }}
        >
          Demo / hybrid — these semantics are enforced by the FastAPI + PostgreSQL backend. The
          Reservation page cancel flow exercises these rules with mock simulation (or live cancel
          when a real reservation UUID is available).
        </p>
      </div>
    </section>
  )
}
