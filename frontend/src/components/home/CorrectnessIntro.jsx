import { Card, SectionHeader } from '../ui'

const CORRECTNESS_CARDS = [
  {
    id: 'anti-oversell',
    eyebrow: 'Transaction safety',
    title: 'Anti-oversell transaction',
    body:
      'Every reservation request acquires a slot-level SELECT … FOR UPDATE lock before touching confirmed counts. This serialises concurrent writes so two requests arriving at the same millisecond cannot both read "1 seat left" and both succeed.',
    tag: 'reservation.py',
  },
  {
    id: 'idempotency',
    eyebrow: 'Replay safety',
    title: 'Idempotency replay',
    body:
      'Duplicate requests — identical customer, slot, and idempotency key — return the existing reservation record without re-entering the lock path. Network retries and double-submits produce no extra rows.',
    tag: 'idempotency pre-check',
  },
  {
    id: 'waitlist',
    eyebrow: 'Fairness guarantee',
    title: 'FIFO waitlist promotion',
    body:
      'When a confirmed reservation is cancelled, the oldest waitlisted entry for that slot is promoted atomically within the same transaction. Order is determined by created_at ASC, id ASC — no gaps, no skips.',
    tag: 'cancel → promote',
  },
  {
    id: 'invariant',
    eyebrow: 'DB invariant evidence',
    title: 'Confirmed count ≤ capacity',
    body:
      'A diagnostic query scans every active slot and returns rows where confirmed_count exceeds capacity. A correct run always returns zero rows — the DB invariant holds. Evidence is documented in the About page alongside the full test suite results.',
    tag: 'invariant check',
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
