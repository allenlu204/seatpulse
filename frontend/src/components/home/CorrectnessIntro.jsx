import { Card, SectionHeader } from '../ui'

const CORRECTNESS_CARDS = [
  {
    id: 'anti-oversell',
    eyebrow: 'No double-booking',
    title: 'Accurate seats, every time',
    body:
      'When two guests request the same last seat at the same moment, exactly one gets it — never both. Seat availability is verified before any reservation is accepted.',
    tag: 'Overselling prevented',
  },
  {
    id: 'idempotency',
    eyebrow: 'No duplicate reservations',
    title: 'Submitting twice changes nothing',
    body:
      'If the same request is submitted more than once, the original reservation is returned unchanged. You will not end up with duplicate bookings from retries or double-clicks.',
    tag: 'Safe to retry',
  },
  {
    id: 'waitlist',
    eyebrow: 'Fair queue',
    title: 'First in, first served',
    body:
      'When a seat opens up, the guest who has been waiting longest moves to confirmed first. Waitlist position is set the moment you join — no gaps, no skips.',
    tag: 'FIFO promotion',
  },
  {
    id: 'invariant',
    eyebrow: 'Accurate capacity',
    title: 'Seat counts you can trust',
    body:
      'Confirmed seat counts are verified on every reservation request. The system never allows more confirmed reservations than a slot can hold. Evidence is on the About page.',
    tag: 'Capacity guaranteed',
  },
]

export default function CorrectnessIntro() {
  return (
    <section
      style={{
        background: 'var(--color-bg)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="Built to stay correct"
          title="Guarantees the system keeps"
          description="These are the properties SeatPulse enforces on every reservation request — not just under ideal conditions, but under concurrent load."
          style={{ marginBottom: 'var(--space-12)' }}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))',
            gap: 'var(--space-6)',
          }}
        >
          {CORRECTNESS_CARDS.map((card) => (
            <Card key={card.id}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', height: '100%' }}>
                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 600,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: 'var(--color-primary)',
                    margin: 0,
                  }}
                >
                  {card.eyebrow}
                </p>

                <h3
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 'var(--text-lg)',
                    fontWeight: 700,
                    color: 'var(--color-text-primary)',
                    margin: 0,
                    lineHeight: 1.3,
                  }}
                >
                  {card.title}
                </h3>

                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-sm)',
                    color: 'var(--color-text-secondary)',
                    lineHeight: 1.65,
                    margin: '0 0 auto',
                  }}
                >
                  {card.body}
                </p>

                <span
                  style={{
                    display: 'inline-block',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    color: 'var(--color-text-secondary)',
                    background: 'var(--color-bg-muted)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '2px var(--space-2)',
                    alignSelf: 'flex-start',
                    marginTop: 'var(--space-4)',
                  }}
                >
                  {card.tag}
                </span>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}
