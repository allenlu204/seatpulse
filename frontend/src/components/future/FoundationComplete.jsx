import { SectionHeader } from '../ui'
import { FOUNDATION_ITEMS } from '../../data/futureRoadmap'

export default function FoundationComplete() {
  return (
    <section
      style={{
        background: 'var(--color-bg)',
        borderBottom: '1px solid var(--color-border)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="Current milestone · Completed"
          title="What is already built."
          description="These items are part of the current portfolio milestone. They represent the backend correctness foundation and the live product flows built on top of it — not proposed or planned."
          style={{ marginBottom: 'var(--space-10)' }}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))',
            gap: 'var(--space-4)',
          }}
        >
          {FOUNDATION_ITEMS.map((item) => (
            <div
              key={item.id}
              style={{
                background: item.conservative
                  ? 'var(--color-bg-muted)'
                  : 'var(--color-success-bg)',
                border: item.conservative
                  ? '1px solid var(--color-border)'
                  : '1px solid var(--badge-confirmed-border)',
                borderRadius: 'var(--card-radius)',
                padding: 'var(--space-5)',
                display: 'flex',
                gap: 'var(--space-3)',
                alignItems: 'flex-start',
              }}
            >
              {/* Status dot */}
              <span
                aria-hidden="true"
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  background: item.conservative
                    ? 'var(--color-border)'
                    : 'var(--color-success)',
                  flexShrink: 0,
                  marginTop: 3,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 9,
                  fontWeight: 700,
                  color: item.conservative
                    ? 'var(--color-text-secondary)'
                    : 'var(--color-surface)',
                }}
              >
                {item.conservative ? '~' : '✓'}
              </span>

              <div style={{ minWidth: 0 }}>
                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-sm)',
                    fontWeight: 700,
                    color: item.conservative
                      ? 'var(--color-text-secondary)'
                      : 'var(--color-text-primary)',
                    margin: '0 0 var(--space-2)',
                    lineHeight: 1.3,
                  }}
                >
                  {item.label}
                </p>
                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-xs)',
                    color: 'var(--color-text-secondary)',
                    margin: 0,
                    lineHeight: 1.55,
                  }}
                >
                  {item.detail}
                </p>
              </div>
            </div>
          ))}
        </div>

        <p
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-xs)',
            color: 'var(--color-text-secondary)',
            margin: 'var(--space-6) 0 0',
            lineHeight: 1.5,
          }}
        >
          ✓ = confirmed complete · ~ = load test plan only, run outputs expected under
          jmeter/results/ after executing. JMeter is supplementary evidence; pytest is
          the correctness proof.
        </p>
      </div>
    </section>
  )
}
