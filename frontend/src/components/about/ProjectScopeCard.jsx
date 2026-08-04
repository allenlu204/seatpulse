import { SectionHeader } from '../ui'

const IS = [
  'FastAPI + PostgreSQL + Docker portfolio project',
  'Backend correctness demo — the value is in the transaction design',
  'A polished demo console for explaining reservation correctness',
  'Evidence layer: pytest integration suite + DB invariant query',
  'A reference implementation for anti-oversell, idempotency, and FIFO waitlist',
  'Live backend integration for reservations, waitlist, and confirmation, with sample data illustrating additional demo scenarios',
]

const IS_NOT = [
  'A production-ready SaaS or real booking platform',
  'A restaurant marketplace (no real search, no addresses, no reviews)',
  'A company with a team, history, or product roadmap that is implemented',
  'A payment or checkout application',
  'An authenticated user product (no login, no session management)',
  'A mobile-first consumer app or restaurant-facing booking tool',
]

export default function ProjectScopeCard() {
  return (
    <section
      style={{
        background: 'var(--color-bg)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="Project scope"
          title="What SeatPulse is and is not."
          description="Framing this correctly matters for portfolio reading. SeatPulse is a correctness-first backend portfolio project, not a product pitch."
          style={{ marginBottom: 'var(--space-10)' }}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))',
            gap: 'var(--space-6)',
          }}
        >
          {/* IS column */}
          <div
            style={{
              background: 'var(--color-surface)',
              border: '1px solid var(--badge-confirmed-border)',
              borderRadius: 'var(--card-radius)',
              boxShadow: 'var(--shadow-sm)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                background: 'var(--color-success-bg)',
                padding: 'var(--space-4) var(--card-padding)',
                borderBottom: '1px solid var(--badge-confirmed-border)',
              }}
            >
              <p
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--color-success)',
                  margin: 0,
                }}
              >
                SeatPulse IS
              </p>
            </div>
            <ul style={{ margin: 0, padding: 'var(--card-padding)', listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {IS.map((item) => (
                <li key={item} style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)', minWidth: 0 }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      background: 'var(--color-success)',
                      color: 'var(--color-surface)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 10,
                      fontWeight: 700,
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  >
                    ✓
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--font-ui)',
                      fontSize: 'var(--text-sm)',
                      color: 'var(--color-text-primary)',
                      lineHeight: 1.55,
                    }}
                  >
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* IS NOT column */}
          <div
            style={{
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--card-radius)',
              boxShadow: 'var(--shadow-sm)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                background: 'var(--color-bg-muted)',
                padding: 'var(--space-4) var(--card-padding)',
                borderBottom: '1px solid var(--color-border)',
              }}
            >
              <p
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--color-text-secondary)',
                  margin: 0,
                }}
              >
                SeatPulse IS NOT
              </p>
            </div>
            <ul style={{ margin: 0, padding: 'var(--card-padding)', listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {IS_NOT.map((item) => (
                <li key={item} style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)', minWidth: 0 }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      background: 'var(--color-border)',
                      color: 'var(--color-text-secondary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 11,
                      fontWeight: 700,
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  >
                    ✕
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--font-ui)',
                      fontSize: 'var(--text-sm)',
                      color: 'var(--color-text-secondary)',
                      lineHeight: 1.55,
                    }}
                  >
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer note */}
        <div
          style={{
            marginTop: 'var(--space-10)',
            borderTop: '1px solid var(--color-border)',
            paddingTop: 'var(--space-6)',
            textAlign: 'center',
          }}
        >
          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-sm)',
              color: 'var(--color-text-secondary)',
              lineHeight: 1.65,
              margin: '0 auto',
              maxWidth: '600px',
            }}
          >
            The correctness guarantees documented in the evidence section are proven by the
            pytest suite running against a real PostgreSQL instance. The frontend visualizes
            those guarantees — but the backend is the source of truth.
          </p>
        </div>
      </div>
    </section>
  )
}
