import { Card, StatusBadge, Button } from '../ui'

function SummaryRow({ label, value, mono = false }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        gap: 'var(--space-4)',
        padding: 'var(--space-3) 0',
        borderBottom: '1px solid var(--color-border)',
        flexWrap: 'wrap',
      }}
    >
      <span
        style={{
          fontFamily: 'var(--font-ui)',
          fontSize: 'var(--text-xs)',
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          color: 'var(--color-text-secondary)',
          flexShrink: 0,
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontFamily: mono ? 'var(--font-mono)' : 'var(--font-ui)',
          fontSize: mono ? 'var(--text-xs)' : 'var(--text-sm)',
          fontWeight: mono ? 400 : 500,
          color: 'var(--color-text-primary)',
          textAlign: 'right',
        }}
      >
        {value}
      </span>
    </div>
  )
}

export default function ConfirmationResult({
  detail,
  restaurant,
  slot,
  formData,
  onReset,
}) {
  const isSuccess = detail.badgeStatus === 'confirmed' || detail.badgeStatus === 'waitlisted'

  return (
    <>
      {/* Full-width status strip */}
      <section
        style={{
          background: detail.statusStripBg,
          borderTop: `2px solid ${detail.statusStripColor}`,
          borderBottom: '1px solid var(--color-border)',
          paddingTop: 'var(--space-4)',
          paddingBottom: 'var(--space-4)',
        }}
      >
        <div className="sp-container">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-3)',
              flexWrap: 'wrap',
            }}
          >
            {/* Functional check/cross icon — 20px as per spec */}
            <span
              aria-hidden="true"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 20,
                height: 20,
                borderRadius: '50%',
                background: detail.statusStripColor,
                color: 'var(--color-surface)',
                fontSize: 11,
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {isSuccess ? '✓' : '!'}
            </span>
            <span
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-sm)',
                fontWeight: 600,
                color: detail.statusStripColor,
              }}
            >
              {detail.statusLabel}
            </span>
            <StatusBadge status={detail.badgeStatus} />
          </div>
        </div>
      </section>

      {/* Result detail section */}
      <section
        style={{
          background: 'var(--color-bg)',
          paddingTop: 'var(--space-16)',
          paddingBottom: 'var(--space-16)',
        }}
      >
        <div className="sp-container">
          <div style={{ maxWidth: '560px', display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>

            {/* Headline + description */}
            <div>
              <p
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--confirmation-sage)',
                  margin: '0 0 var(--space-3)',
                }}
              >
                {detail.eyebrow}
              </p>

              <h2
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'var(--text-2xl)',
                  fontWeight: 700,
                  color: 'var(--color-text-primary)',
                  margin: '0 0 var(--space-4)',
                  lineHeight: 1.2,
                }}
              >
                {detail.headline}
              </h2>

              <p
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-sm)',
                  color: 'var(--color-text-secondary)',
                  lineHeight: 1.65,
                  margin: 0,
                }}
              >
                {detail.description}
              </p>
            </div>

            {/* Reservation + customer summary card */}
            <Card>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: 'var(--color-text-secondary)',
                    margin: '0 0 var(--space-4)',
                  }}
                >
                  Reservation details
                </p>

                <SummaryRow label="Restaurant" value={restaurant.name} />
                <SummaryRow label="Slot" value={slot.serviceLabel} />
                <SummaryRow label="Time" value={slot.timeLabel} />
                <SummaryRow label="Party size" value={`${detail.partySize} ${detail.partySize === 1 ? 'guest' : 'guests'}`} />

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 'var(--space-4)',
                    padding: 'var(--space-3) 0',
                    borderBottom: '1px solid var(--color-border)',
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'var(--font-ui)',
                      fontSize: 'var(--text-xs)',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    Status
                  </span>
                  <StatusBadge status={detail.badgeStatus} />
                </div>

                {/* Customer info */}
                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: 'var(--color-text-secondary)',
                    margin: 'var(--space-5) 0 var(--space-3)',
                  }}
                >
                  Customer
                </p>

                {formData.name && <SummaryRow label="Name" value={formData.name} />}
                {formData.email && <SummaryRow label="Email" value={formData.email} mono />}
                {formData.phone && <SummaryRow label="Phone" value={formData.phone} />}

                {/* HTTP result note */}
                <div
                  style={{
                    marginTop: 'var(--space-5)',
                    padding: 'var(--space-3)',
                    background: 'var(--color-bg-muted)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <p
                    style={{
                      fontFamily: 'var(--font-ui)',
                      fontSize: 'var(--text-xs)',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      color: 'var(--color-text-secondary)',
                      margin: '0 0 var(--space-1)',
                    }}
                  >
                    Backend response (mock)
                  </p>
                  <p
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 'var(--text-xs)',
                      color: 'var(--color-text-primary)',
                      margin: 0,
                    }}
                  >
                    {detail.httpResult}
                  </p>
                </div>
              </div>
            </Card>

            {/* Idempotency note — plain text only, never a badge */}
            {detail.idempotencyNote && (
              <p
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-text-secondary)',
                  lineHeight: 1.6,
                  margin: 0,
                  padding: 'var(--space-3) var(--space-4)',
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderLeft: '3px solid var(--confirmation-sage)',
                  borderRadius: 'var(--radius-md)',
                }}
              >
                {detail.idempotencyNote}
              </p>
            )}

            {/* Mock note */}
            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-xs)',
                color: 'var(--color-text-secondary)',
                margin: 0,
                lineHeight: 1.5,
                textAlign: 'center',
                opacity: 0.75,
              }}
            >
              Mock simulation only — no real reservation was created.
              No data was sent to any server.
            </p>

            {/* Action row — all ghost, no second primary */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-3)',
              }}
            >
              <Button variant="ghost" size="md" onClick={onReset} style={{ width: '100%' }}>
                Try another scenario
              </Button>

              <a
                href="/"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: 'var(--button-height)',
                  padding: '0 var(--space-6)',
                  fontSize: 'var(--text-base)',
                  fontFamily: 'var(--font-ui)',
                  fontWeight: 600,
                  color: 'var(--color-text-secondary)',
                  background: 'transparent',
                  border: 'none',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  width: '100%',
                  boxSizing: 'border-box',
                  textAlign: 'center',
                }}
              >
                Back to home
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
