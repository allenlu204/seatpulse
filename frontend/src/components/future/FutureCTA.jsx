import { Button } from '../ui'

export default function FutureCTA() {
  return (
    <section
      style={{
        background: 'var(--future-section-bg)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <div
          style={{
            maxWidth: '560px',
            margin: '0 auto',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 'var(--space-6)',
          }}
        >
          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              color: 'var(--color-primary)',
              margin: 0,
            }}
          >
            Start with the demo
          </p>

          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.5rem, 4vw, 2.5rem)',
              fontWeight: 700,
              color: 'var(--color-text-primary)',
              margin: 0,
              lineHeight: 1.15,
            }}
          >
            The backend correctness is already there.
          </h2>

          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-base)',
              color: 'var(--color-text-secondary)',
              lineHeight: 1.7,
              margin: 0,
              maxWidth: '440px',
            }}
          >
            The reservation demo simulates all four outcomes — confirmed, waitlisted,
            slot full, and waitlist full — against the backend correctness semantics
            described in the evidence section.
          </p>

          {/* ONE primary CTA */}
          <Button
            variant="primary"
            size="lg"
            onClick={() => { window.location.href = '/reservation' }}
          >
            View reservation demo
          </Button>

          {/* Secondary ghost actions */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 'var(--space-4)',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <Button
              variant="ghost"
              size="md"
              onClick={() => { window.location.href = '/about' }}
            >
              Read evidence
            </Button>
            <a
              href="/"
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-sm)',
                color: 'var(--color-text-secondary)',
                textDecoration: 'underline',
                textUnderlineOffset: '3px',
              }}
            >
              Back home
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
