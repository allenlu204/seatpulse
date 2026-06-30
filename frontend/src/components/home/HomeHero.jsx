import { Link } from 'react-router-dom'

export default function HomeHero() {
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
            gridTemplateColumns: '1fr',
            gap: 'var(--space-12)',
            alignItems: 'center',
          }}
          className="hero-grid"
        >
          {/* Text column */}
          <div style={{ maxWidth: '560px', minWidth: 0 }}>
            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'var(--color-primary)',
                margin: '0 0 var(--space-4)',
              }}
            >
              Restaurant reservation &amp; waitlist system
            </p>

            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2rem, 5vw, 3.25rem)',
                fontWeight: 700,
                lineHeight: 1.15,
                color: 'var(--color-text-primary)',
                margin: '0 0 var(--space-6)',
              }}
            >
              Seat management
              <br />
              <span style={{ color: 'var(--color-primary)' }}>that never oversells.</span>
            </h1>

            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-lg)',
                color: 'var(--color-text-secondary)',
                lineHeight: 1.65,
                margin: '0 0 var(--space-10)',
                maxWidth: '480px',
              }}
            >
              A reservation and waitlist system built to stay correct under pressure.
              Anti-oversell transactions, FIFO waitlist promotion, and idempotent replay —
              enforced by the backend on every request.
            </p>

            {/* ONE primary CTA for the entire page */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-4)' }}>
              <Link
                to="/reservation"
                className="sp-btn sp-btn--primary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 'var(--space-2)',
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-base)',
                  fontWeight: 600,
                  color: 'var(--color-primary-fg)',
                  background: 'var(--color-primary)',
                  border: 'none',
                  borderRadius: 'var(--radius-md)',
                  padding: 'var(--space-3) var(--space-8)',
                  textDecoration: 'none',
                  cursor: 'pointer',
                  transition: 'opacity 0.15s',
                }}
              >
                Start reservation
              </Link>
              <Link
                to="/about"
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-sm)',
                  fontWeight: 500,
                  color: 'var(--color-text-secondary)',
                  textDecoration: 'underline',
                  textUnderlineOffset: '3px',
                }}
              >
                View evidence
              </Link>
            </div>
          </div>

          {/* Visual placeholder */}
          <div
            aria-hidden="true"
            style={{
              borderRadius: 'var(--card-radius)',
              overflow: 'hidden',
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg-muted)',
              minHeight: '240px',
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
              padding: 'var(--space-6)',
              position: 'relative',
            }}
          >
            {/* Decorative colour bands */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(135deg, var(--waitlist-cream) 0%, var(--color-bg-muted) 55%, var(--confirmation-bg) 100%)',
                opacity: 0.6,
              }}
            />
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                background: 'rgba(255,255,255,0.82)',
                backdropFilter: 'blur(4px)',
                borderRadius: 'var(--radius-md)',
                padding: 'var(--space-4) var(--space-5)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-2)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <span
                  style={{ fontSize: 13, color: 'var(--color-success)' }}
                  aria-hidden="true"
                >
                  ✓
                </span>
                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-sm)',
                    fontWeight: 600,
                    color: 'var(--color-success)',
                    margin: 0,
                  }}
                >
                  Reservation confirmed
                </p>
              </div>
              <p
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-text-secondary)',
                  margin: 0,
                }}
              >
                Glasshouse Bistro · Dinner · Tonight · 2 guests
              </p>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media (min-width: 768px) {
          .hero-grid { grid-template-columns: 55% 1fr !important; }
        }
      `}</style>
    </section>
  )
}
