/**
 * Hero composition follows the Wix reference site's "contact/about" page:
 * one dominant full-width image at top, single-column text stacked below —
 * not a two-column split. Image is reused from the existing wix-home asset
 * set (already used elsewhere on Home) — no new asset added.
 */
export default function AboutHero() {
  return (
    <section
      style={{
        background: 'var(--color-bg)',
        borderBottom: '1px solid var(--color-border)',
        paddingTop: 'var(--space-12)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <div
          style={{
            borderRadius: 'var(--card-radius)',
            overflow: 'hidden',
            marginBottom: 'var(--space-10)',
            border: '1px solid var(--color-border)',
          }}
        >
          <img
            src="/wix-home/home-image-04.avif"
            alt="Restaurant dining scene from the SeatPulse reservation demo"
            style={{
              display: 'block',
              width: '100%',
              height: 'clamp(180px, 32vw, 360px)',
              objectFit: 'cover',
              objectPosition: 'center',
            }}
          />
        </div>

        <div style={{ maxWidth: '680px' }}>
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
              { label: 'Automated pytest regression suite' },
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
      </div>
    </section>
  )
}
