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
            Make a reservation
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
            Choose a venue.
            <br />
            <span style={{ color: 'var(--color-primary)' }}>
              Reserve your seat.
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
            Select a restaurant and time slot below, then enter your details.
            You'll see immediately whether your reservation is confirmed or if
            you've been added to the waitlist.
          </p>

          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-sm)',
              color: 'var(--reservation-hero-text-secondary)',
              margin: 0,
              opacity: 0.65,
            }}
          >
            Complete the steps below to continue ↓
          </p>
        </div>
      </div>
    </section>
  )
}
