import { Link } from 'react-router-dom'

export default function HomeCTA() {
  return (
    <section
      style={{
        background: 'var(--color-bg)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
        textAlign: 'center',
      }}
    >
      <div className="sp-container" style={{ maxWidth: '560px' }}>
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
          Ready to reserve?
        </p>

        <h2
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(1.5rem, 3vw, 2.25rem)',
            fontWeight: 700,
            color: 'var(--color-text-primary)',
            margin: '0 0 var(--space-6)',
            lineHeight: 1.2,
          }}
        >
          Make a reservation that stays correct.
        </h2>

        <p
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-base)',
            color: 'var(--color-text-secondary)',
            lineHeight: 1.65,
            margin: '0 0 var(--space-10)',
          }}
        >
          Choose a venue, pick a slot, and submit. The backend handles anti-oversell, waitlist promotion, and idempotency — the result reflects what the system actually decided.
          Demo mode: this flow uses mock data until API connection is enabled.
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
          {/* Ghost CTA — not the primary, which lives in the hero */}
          <Link
            to="/reservation"
            className="sp-btn sp-btn--ghost"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-base)',
              fontWeight: 600,
              color: 'var(--color-secondary)',
              background: 'transparent',
              border: '1.5px solid var(--color-secondary)',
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
              display: 'inline-flex',
              alignItems: 'center',
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-sm)',
              color: 'var(--color-text-secondary)',
              textDecoration: 'underline',
              textUnderlineOffset: '3px',
              padding: 'var(--space-3) var(--space-4)',
            }}
          >
            View evidence
          </Link>
        </div>
      </div>
    </section>
  )
}
