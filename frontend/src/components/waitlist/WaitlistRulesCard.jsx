import { SectionHeader } from '../ui'

const RULES = [
  {
    id: 'capacity',
    label: 'Default waitlist capacity',
    value: '20 entries per slot',
    detail: 'Configurable at the service level. When waitlistedCount reaches waitlistCapacity, the slot state becomes waitlist_full.',
  },
  {
    id: 'full-state',
    label: 'waitlist_full condition',
    value: 'waitlistedCount >= waitlistCapacity',
    detail: 'No further waitlist entries are accepted. The frontend shows a StatusBadge: waitlist_full.',
  },
  {
    id: 'separation',
    label: 'Confirmed vs waitlisted',
    value: 'Completely separate counts',
    detail: 'Waitlisted reservations are never counted toward confirmed capacity. The CapacityMeter only reflects confirmedCount / capacity.',
  },
  {
    id: 'invariant',
    label: 'DB invariant',
    value: 'confirmed_count ≤ capacity',
    detail: 'This invariant holds at all times. The diagnostic query returns 0 rows when the system is correct.',
    code: 'SELECT slot_id WHERE confirmed_count > capacity',
  },
]

export default function WaitlistRulesCard() {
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
          eyebrow="Waitlist rules"
          title="Capacity semantics"
          description="These rules are enforced by the backend service layer. The frontend displays them; it does not enforce them."
          style={{ marginBottom: 'var(--space-10)' }}
        />

        <div style={{ maxWidth: '720px' }}>
          <div
            style={{
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--card-radius)',
              overflow: 'hidden',
            }}
          >
            {RULES.map((rule, i) => (
              <div
                key={rule.id}
                style={{
                  padding: 'var(--space-5) var(--space-6)',
                  borderTop: i > 0 ? '1px solid var(--color-border)' : 'none',
                  display: 'grid',
                  gridTemplateColumns: 'minmax(min(200px, 100%), 1fr) 2fr',
                  gap: 'var(--space-6)',
                  alignItems: 'flex-start',
                }}
                className="rules-row"
              >
                <div>
                  <p
                    style={{
                      fontFamily: 'var(--font-ui)',
                      fontSize: 'var(--text-xs)',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      color: 'var(--color-text-secondary)',
                      margin: '0 0 var(--space-1)',
                    }}
                  >
                    {rule.label}
                  </p>
                  <p
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 'var(--text-sm)',
                      fontWeight: 600,
                      color: 'var(--color-text-primary)',
                      margin: 0,
                    }}
                  >
                    {rule.value}
                  </p>
                </div>
                <div>
                  <p
                    style={{
                      fontFamily: 'var(--font-ui)',
                      fontSize: 'var(--text-sm)',
                      color: 'var(--color-text-secondary)',
                      lineHeight: 1.6,
                      margin: 0,
                    }}
                  >
                    {rule.detail}
                  </p>
                  {rule.code && (
                    <span
                      style={{
                        display: 'inline-block',
                        marginTop: 'var(--space-2)',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '11px',
                        color: 'var(--color-text-secondary)',
                        background: 'var(--color-bg-muted)',
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '3px var(--space-2)',
                      }}
                    >
                      {rule.code}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 600px) {
          .rules-row { grid-template-columns: 1fr !important; gap: var(--space-2) !important; }
        }
      `}</style>
    </section>
  )
}
