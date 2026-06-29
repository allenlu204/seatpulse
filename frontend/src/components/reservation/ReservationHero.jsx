export default function ReservationHero() {
  return (
    <section
      style={{
        background: 'var(--color-secondary)',
        borderBottom: '1px solid var(--reservation-hero-border)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <div style={{ maxWidth: '640px' }}>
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
            Demo mode
          </p>

          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.75rem, 4vw, 3rem)',
              fontWeight: 700,
              lineHeight: 1.15,
              color: 'var(--color-text-inverse)',
              margin: '0 0 var(--space-6)',
            }}
          >
            Reserve a slot.
            <br />
            <span style={{ color: 'var(--color-primary)' }}>
              The backend enforces correctness.
            </span>
          </h1>

          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-base)',
              color: 'var(--reservation-hero-text-secondary)',
              lineHeight: 1.65,
              margin: '0 0 var(--space-8)',
            }}
          >
            Demo mode: this flow uses mock data until API connection is enabled.
            The backend correctness rules shown here — anti-oversell, idempotency
            replay, and FIFO waitlist promotion — match the existing service design.
          </p>

          <div
            style={{
              display: 'flex',
              gap: 'var(--space-8)',
              flexWrap: 'wrap',
            }}
          >
            {[
              { label: 'Anti-oversell', detail: 'SELECT … FOR UPDATE slot lock' },
              { label: 'Idempotency', detail: 'replay returns existing record' },
              { label: 'FIFO waitlist', detail: 'oldest entry promoted on cancel' },
            ].map(({ label, detail }) => (
              <div key={label}>
                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 600,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: 'var(--color-primary)',
                    margin: '0 0 2px',
                  }}
                >
                  {label}
                </p>
                <p
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 'var(--text-xs)',
                    color: 'var(--reservation-hero-text-secondary)',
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
              color: 'var(--reservation-hero-text-secondary)',
              margin: 'var(--space-8) 0 0',
              opacity: 0.65,
            }}
          >
            Select a venue below to begin ↓
          </p>
        </div>
      </div>
    </section>
  )
}
