export default function FutureHero() {
  return (
    <section
      style={{
        background: 'var(--future-section-bg)',
        borderBottom: '3px solid var(--future-sunlight-gold)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-14)',
      }}
    >
      <div className="sp-container">
        <div style={{ maxWidth: '680px' }}>
          {/* Scope label chips */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 'var(--space-2)',
              marginBottom: 'var(--space-6)',
            }}
          >
            {['Roadmap only', 'Not implemented yet', 'Future exploration'].map((label) => (
              <span
                key={label}
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--color-primary)',
                  background: 'rgba(224, 123, 57, 0.1)',
                  border: '1px solid var(--future-card-border)',
                  borderRadius: 'var(--radius-pill)',
                  padding: '3px var(--space-3)',
                  whiteSpace: 'nowrap',
                }}
              >
                {label}
              </span>
            ))}
          </div>

          {/* Headline */}
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(2rem, 5vw, 3.5rem)',
              fontWeight: 700,
              color: 'var(--color-text-primary)',
              margin: '0 0 var(--space-4)',
              lineHeight: 1.1,
            }}
          >
            Future{' '}
            <span style={{ color: 'var(--color-primary)' }}>Vision</span>
          </h1>

          <p
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1rem, 2.5vw, 1.5rem)',
              fontWeight: 400,
              color: 'var(--color-text-secondary)',
              margin: '0 0 var(--space-8)',
              lineHeight: 1.35,
              fontStyle: 'italic',
            }}
          >
            Where SeatPulse can go next.
          </p>

          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-base)',
              color: 'var(--color-text-secondary)',
              lineHeight: 1.7,
              margin: '0 0 var(--space-10)',
            }}
          >
            SeatPulse already demonstrates its core backend correctness concepts —
            anti-oversell transactions, idempotency, FIFO waitlist promotion, and a
            provable DB invariant. This page describes{' '}
            <strong style={{ color: 'var(--color-text-primary)' }}>
              possible future extensions
            </strong>{' '}
            only. Roadmap items are explicitly labeled{' '}
            <em>Proposed</em>, <em>Planned</em>, or <em>Not started</em>.
            Nothing here is implemented unless it appears on the completed foundation list.
          </p>

          {/* Subtle divider + path hint, echoing the reference site's restrained
              section separators rather than a loud CTA banner */}
          <div
            style={{
              borderTop: '1px solid var(--future-card-border)',
              paddingTop: 'var(--space-5)',
            }}
          >
            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                color: 'var(--color-text-secondary)',
                margin: 0,
                letterSpacing: '0.04em',
              }}
            >
              ↓ Completed foundation · Near-term extensions · AI workflow · Scope guard · CTA
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
