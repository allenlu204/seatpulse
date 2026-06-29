/**
 * ConfirmationHero — narrow ivory hero for the Reservation Confirmation page.
 *
 * Visual direction: bright ivory / cream, calm, professional.
 * CSS-only still-life placeholder (plate, card, leaf) — no external images.
 * No buttons. No payment UI. Not a payment page.
 */
export default function ConfirmationHero() {
  return (
    <section
      style={{
        background: 'var(--confirmation-bg)',
        borderBottom: '1px solid var(--color-border)',
      }}
    >
      {/* Text zone */}
      <div
        className="sp-container"
        style={{ paddingTop: 'var(--space-12)', paddingBottom: 'var(--space-8)' }}
      >
        <p
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-xs)',
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--confirmation-sage)',
            margin: '0 0 var(--space-3)',
          }}
        >
          Reservation confirmation · Mock simulation
        </p>

        <h1
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(1.75rem, 4vw, 3rem)',
            fontWeight: 700,
            color: 'var(--color-text-primary)',
            margin: '0 0 var(--space-4)',
            lineHeight: 1.15,
          }}
        >
          Review your reservation.
        </h1>

        <p
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-base)',
            color: 'var(--color-text-secondary)',
            lineHeight: 1.65,
            margin: '0 0 var(--space-3)',
            maxWidth: '580px',
          }}
        >
          Review your restaurant, slot, and guest details below. When ready,
          confirm to see a mock reservation result.
        </p>

        {/* Explicit non-payment disclaimer */}
        <p
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-sm)',
            color: 'var(--color-text-secondary)',
            background: 'rgba(139, 175, 122, 0.1)',
            border: '1px solid var(--confirmation-sage)',
            borderRadius: 'var(--radius-md)',
            padding: 'var(--space-2) var(--space-4)',
            margin: 0,
            lineHeight: 1.5,
          }}
        >
          <span
            style={{
              width: 16,
              height: 16,
              flexShrink: 0,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 13,
              color: 'var(--confirmation-sage)',
            }}
            aria-hidden="true"
          >
            ✓
          </span>
          <span>
            <strong style={{ color: 'var(--color-text-primary)' }}>
              Not a payment page.
            </strong>{' '}
            No purchasing, pricing, or financial information is involved.
            This is a reservation confirmation demo only.
          </span>
        </p>
      </div>

      {/* CSS-only still-life band — suggests the visual direction without external images */}
      <div
        aria-hidden="true"
        style={{
          minHeight: '120px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 'var(--space-8)',
          padding: 'var(--space-6)',
          background: 'linear-gradient(to bottom, var(--confirmation-bg) 0%, var(--color-surface) 100%)',
          borderTop: '1px solid var(--color-border)',
        }}
      >
        {/* Ceramic plate — circle */}
        <div
          style={{
            width: 72,
            height: 72,
            borderRadius: '50%',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            boxShadow: '0 2px 12px rgba(139, 175, 122, 0.12), var(--shadow-md)',
            flexShrink: 0,
          }}
        />

        {/* Reservation card — rounded rectangle with line marks */}
        <div
          style={{
            width: 112,
            height: 68,
            borderRadius: 'var(--radius-lg)',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            boxShadow: 'var(--shadow-md)',
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
          }}
        >
          {[{ w: 56, accent: true }, { w: 36, accent: false }, { w: 44, accent: false }].map(({ w, accent }, i) => (
            <div
              key={i}
              style={{
                width: w,
                height: 3,
                borderRadius: 'var(--radius-pill)',
                background: accent ? 'var(--confirmation-sage)' : 'var(--color-border)',
              }}
            />
          ))}
        </div>

        {/* Leaf — asymmetric teardrop */}
        <div
          style={{
            width: 26,
            height: 38,
            borderRadius: '50% 50% 50% 10% / 60% 60% 40% 40%',
            background: 'var(--confirmation-sage-tint)',
            border: '1.5px solid var(--confirmation-sage)',
            flexShrink: 0,
          }}
        />
      </div>
    </section>
  )
}
