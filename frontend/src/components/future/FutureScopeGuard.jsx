import { SectionHeader } from '../ui'
import { NOT_IMPLEMENTED } from '../../data/futureRoadmap'

export default function FutureScopeGuard() {
  return (
    <section
      style={{
        background: 'var(--color-bg-muted)',
        borderBottom: '1px solid var(--color-border)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="Scope guard"
          title="What is not implemented yet."
          description="These items are intentionally out of scope for the current portfolio milestone. The current value of SeatPulse is backend correctness under concurrency — not product completeness."
          style={{ marginBottom: 'var(--space-10)' }}
        />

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
              Not implemented · Out of current scope
            </p>
          </div>

          <ul
            style={{
              margin: 0,
              padding: 'var(--card-padding)',
              listStyle: 'none',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))',
              gap: 'var(--space-3)',
            }}
          >
            {NOT_IMPLEMENTED.map((item) => (
              <li
                key={item}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 'var(--space-3)',
                  minWidth: 0,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: '50%',
                    background: 'var(--color-bg-muted)',
                    border: '1px solid var(--color-border)',
                    color: 'var(--color-text-secondary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 10,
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

        <p
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-sm)',
            color: 'var(--color-text-secondary)',
            margin: 'var(--space-8) 0 0',
            lineHeight: 1.7,
            maxWidth: '620px',
          }}
        >
          This is a portfolio project focused on backend correctness under concurrency.
          The value is in the transaction design, the test evidence, and the provable DB invariant —
          not in the breadth of features. Items above are intentionally excluded from this milestone
          and would require separate design and implementation work if pursued.
        </p>
      </div>
    </section>
  )
}
