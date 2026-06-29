export default function WaitlistHero() {
  return (
    <section
      style={{
        background: 'var(--waitlist-cream)',
        borderTop: '3px solid var(--waitlist-sunlight-gold)',
        borderBottom: '1px solid var(--color-border)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <div style={{ maxWidth: '620px' }}>
          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: 'var(--waitlist-terracotta-accent)',
              margin: '0 0 var(--space-4)',
            }}
          >
            Demo mode · Waitlist
          </p>

          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.75rem, 4vw, 3rem)',
              fontWeight: 700,
              lineHeight: 1.15,
              color: 'var(--color-text-primary)',
              margin: '0 0 var(--space-6)',
            }}
          >
            Join the waitlist.
            <br />
            <span style={{ color: 'var(--waitlist-sunlight-gold)' }}>
              Your position is held by the backend.
            </span>
          </h1>

          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-base)',
              color: 'var(--color-text-secondary)',
              lineHeight: 1.65,
              margin: '0 0 var(--space-8)',
            }}
          >
            When a slot is full and waitlist is enabled, the backend places the request into a
            FIFO queue. The oldest waitlisted entry is promoted automatically when a confirmed
            reservation is cancelled. Demo mode: this flow uses mock data — no real waitlist
            entry is created until API connection is enabled.
          </p>

          <div
            style={{
              display: 'flex',
              gap: 'var(--space-8)',
              flexWrap: 'wrap',
            }}
          >
            {[
              { label: 'Queue order', detail: 'FIFO — oldest entry first' },
              { label: 'Promotion trigger', detail: 'confirmed reservation cancelled' },
              { label: 'Invariant', detail: 'confirmed_count ≤ capacity always' },
            ].map(({ label, detail }) => (
              <div key={label}>
                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 600,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: 'var(--waitlist-terracotta-accent)',
                    margin: '0 0 2px',
                  }}
                >
                  {label}
                </p>
                <p
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 'var(--text-xs)',
                    color: 'var(--color-text-secondary)',
                    margin: 0,
                  }}
                >
                  {detail}
                </p>
              </div>
            ))}
          </div>

          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-sm)',
              color: 'var(--color-text-secondary)',
              margin: 'var(--space-8) 0 0',
              opacity: 0.7,
            }}
          >
            See the full slot details and form below ↓
          </p>
        </div>
      </div>
    </section>
  )
}
