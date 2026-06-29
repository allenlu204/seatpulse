import { PYTEST_SUMMARY } from '../../data/aboutEvidence'

export default function AboutHero() {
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
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(min(480px, 100%), 1fr) minmax(min(280px, 100%), auto)',
            gap: 'var(--space-12)',
            alignItems: 'start',
          }}
          className="about-hero-grid"
        >
          {/* Left: editorial text */}
          <div style={{ minWidth: 0 }}>
            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: 'var(--color-primary)',
                margin: '0 0 var(--space-4)',
              }}
            >
              Portfolio project · Backend correctness
            </p>

            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2rem, 5vw, 3.5rem)',
                fontWeight: 700,
                color: 'var(--color-text-primary)',
                margin: '0 0 var(--space-3)',
                lineHeight: 1.1,
              }}
            >
              About SeatPulse
            </h1>

            <p
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1rem, 2.5vw, 1.5rem)',
                fontWeight: 400,
                color: 'var(--color-text-secondary)',
                margin: '0 0 var(--space-6)',
                lineHeight: 1.35,
                fontStyle: 'italic',
              }}
            >
              Backend correctness, visualized.
            </p>

            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-base)',
                color: 'var(--color-text-secondary)',
                lineHeight: 1.7,
                margin: '0 0 var(--space-8)',
                maxWidth: '520px',
              }}
            >
              SeatPulse is a <strong style={{ color: 'var(--color-text-primary)' }}>FastAPI +
              PostgreSQL + Docker</strong> backend portfolio project. Its core value is
              reservation correctness under concurrency — preventing overselling, ensuring
              FIFO waitlist promotion, and maintaining a provable DB invariant.
              This frontend is a demo console and evidence layer; the source of correctness
              is the backend transaction design, pytest test suite, and database invariant query.
            </p>

            {/* Key fact pills */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
              {[
                { label: 'FastAPI + PostgreSQL + Docker' },
                { label: `pytest: ${PYTEST_SUMMARY.passed} passed, ${PYTEST_SUMMARY.warnings} warning` },
                { label: 'DB invariant: (0 rows)' },
              ].map(({ label }) => (
                <span
                  key={label}
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 'var(--text-xs)',
                    color: 'var(--color-text-secondary)',
                    background: 'var(--color-bg-muted)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-pill)',
                    padding: '3px var(--space-3)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {label}
                </span>
              ))}
            </div>
          </div>

          {/* Right: CSS-only editorial "model" block */}
          <div
            aria-hidden="true"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-3)',
              minWidth: 0,
            }}
            className="about-hero-model"
          >
            {[
              { label: 'React demo console',        shade: 'var(--color-bg-muted)',   height: 44 },
              { label: 'FastAPI service layer',      shade: 'var(--color-border)',     height: 56 },
              { label: 'PostgreSQL',                 shade: 'var(--color-secondary)',  height: 72, dark: true },
              { label: 'SELECT … FOR UPDATE lock',  shade: 'var(--color-border)',     height: 40, mono: true },
              { label: 'pytest · JMeter evidence',  shade: 'var(--color-success-bg)', height: 44 },
              { label: 'DB invariant: (0 rows)',     shade: 'var(--color-success-bg)', height: 36, mono: true },
            ].map((block, i) => (
              <div
                key={i}
                style={{
                  height: block.height,
                  background: block.shade,
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  alignItems: 'center',
                  paddingLeft: 'var(--space-4)',
                  paddingRight: 'var(--space-4)',
                }}
              >
                <span
                  style={{
                    fontFamily: block.mono ? 'var(--font-mono)' : 'var(--font-ui)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: block.dark ? 400 : 500,
                    color: block.dark ? 'var(--color-text-inverse)' : 'var(--color-text-secondary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {block.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 767px) {
          .about-hero-grid   { grid-template-columns: 1fr !important; }
          .about-hero-model  { display: none !important; }
        }
      `}</style>
    </section>
  )
}
