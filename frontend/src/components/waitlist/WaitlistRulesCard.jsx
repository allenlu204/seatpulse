import { SectionHeader } from '../ui'

const RULES = [
  {
    id: 'capacity',
    label: 'Waitlist limit',
    value: 'Up to 20 entries per slot',
    detail: 'When the waitlist is full, no new entries are accepted. The slot shows a "Waitlist full" status.',
  },
  {
    id: 'full-state',
    label: 'Waitlist full',
    value: 'No more entries accepted',
    detail: 'When both confirmed seats and waitlist entries are at capacity, the slot is fully closed to new requests.',
  },
  {
    id: 'separation',
    label: 'Confirmed vs waitlisted',
    value: 'Tracked separately',
    detail: 'Waitlisted guests do not occupy a confirmed seat. Confirmed seat count and waitlist count are independent of each other.',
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
          title="How the waitlist works"
          description="These rules apply to every slot. The waitlist and confirmed seats are always tracked independently."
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
