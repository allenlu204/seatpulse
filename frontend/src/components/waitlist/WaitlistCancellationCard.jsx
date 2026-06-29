import { SectionHeader, StatusBadge } from '../ui'

const COMPARISON = [
  {
    id: 'waitlisted-cancel',
    badge: 'waitlisted',
    title: 'Cancel your waitlist entry',
    outcome: 'cancelled',
    rows: [
      { label: 'Promotion triggered?', value: 'No', highlight: false },
      { label: 'Confirmed count changes?', value: 'No', highlight: false },
      { label: 'DB invariant affected?', value: 'No — count was never held', highlight: false },
      { label: 'Other queue entries?', value: 'Unchanged, shift stays', highlight: false },
    ],
    note: 'Waitlisted entries never held a confirmed seat. Cancelling one does not release confirmed capacity and cannot trigger promotion.',
    accentColor: 'var(--color-warning)',
  },
  {
    id: 'confirmed-cancel',
    badge: 'confirmed',
    title: 'Cancel a confirmed reservation',
    outcome: 'cancelled',
    rows: [
      { label: 'Promotion triggered?', value: 'Yes — if waitlist exists', highlight: true },
      { label: 'Confirmed count changes?', value: 'Decrements by 1', highlight: true },
      { label: 'DB invariant affected?', value: 'Rebalanced — still valid', highlight: false },
      { label: 'Oldest waitlisted entry?', value: 'Promoted to confirmed', highlight: true },
    ],
    note: 'Cancelling a confirmed reservation releases one confirmed seat. If a waitlisted entry exists, the backend atomically promotes the oldest — ORDER BY created_at ASC, id ASC.',
    accentColor: 'var(--confirmation-sage)',
  },
]

const cellLabel = {
  fontFamily: 'var(--font-ui)',
  fontSize: 'var(--text-xs)',
  color: 'var(--color-text-secondary)',
  margin: 0,
  lineHeight: 1.5,
}

const cellValue = (highlight) => ({
  fontFamily: 'var(--font-mono)',
  fontSize: 'var(--text-xs)',
  fontWeight: 600,
  color: highlight ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
  margin: 0,
  textAlign: 'right',
  flexShrink: 0,
})

export default function WaitlistCancellationCard() {
  return (
    <section
      style={{
        background: 'var(--color-bg)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
        borderTop: '1px solid var(--color-border)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="Cancellation semantics"
          title="Cancelling a waitlist entry"
          description="Waitlisted and confirmed cancellations behave differently. Only a confirmed cancellation can trigger FIFO promotion."
          style={{ marginBottom: 'var(--space-10)' }}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))',
            gap: 'var(--space-6)',
            maxWidth: '760px',
          }}
        >
          {COMPARISON.map((col) => (
            <div
              key={col.id}
              style={{
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderTop: `3px solid ${col.accentColor}`,
                borderRadius: 'var(--card-radius)',
                padding: 'var(--card-padding)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-4)',
              }}
            >
              {/* Status transition */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                <StatusBadge status={col.badge} />
                <span style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                  &rarr;
                </span>
                <StatusBadge status={col.outcome} />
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
                {col.title}
              </h3>

              {/* Comparison rows */}
              <div
                style={{
                  background: 'var(--color-bg-muted)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  overflow: 'hidden',
                  flex: 1,
                }}
              >
                {col.rows.map((row, i) => (
                  <div
                    key={row.label}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 'var(--space-3)',
                      padding: 'var(--space-2) var(--space-3)',
                      borderTop: i > 0 ? '1px solid var(--color-border)' : 'none',
                      flexWrap: 'wrap',
                    }}
                  >
                    <p style={cellLabel}>{row.label}</p>
                    <p style={cellValue(row.highlight)}>{row.value}</p>
                  </div>
                ))}
              </div>

              {/* Explanation note */}
              <p
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-sm)',
                  color: 'var(--color-text-secondary)',
                  lineHeight: 1.65,
                  margin: 0,
                  borderTop: '1px solid var(--color-border)',
                  paddingTop: 'var(--space-3)',
                }}
              >
                {col.note}
              </p>
            </div>
          ))}
        </div>

        {/* API endpoint note */}
        <div
          style={{
            maxWidth: '760px',
            marginTop: 'var(--space-6)',
            padding: 'var(--space-3) var(--space-4)',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-4)',
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '11px',
              color: 'var(--color-text-secondary)',
              background: 'var(--color-bg-muted)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-sm)',
              padding: '3px var(--space-2)',
              flexShrink: 0,
            }}
          >
            POST /reservations/&#x7b;id&#x7d;/cancel
          </span>
          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-xs)',
              color: 'var(--color-text-secondary)',
              margin: 0,
              lineHeight: 1.5,
            }}
          >
            No request body. Returns HTTP 200 with the cancelled reservation only. Promoted entry
            lookup requires <span style={{ fontFamily: 'var(--font-mono)' }}>GET /reservations/&#x7b;id&#x7d;</span> which does not yet exist.
          </p>
        </div>
      </div>
    </section>
  )
}
