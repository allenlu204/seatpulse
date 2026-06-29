import { SectionHeader } from '../ui'

const PROMOTION_STEPS = [
  {
    id: 'trigger',
    number: '01',
    title: 'A confirmed seat is released',
    body: 'A confirmed reservation is cancelled. The backend decrements the confirmed count for that slot, making room for one new confirmed entry.',
  },
  {
    id: 'fifo-select',
    number: '02',
    title: 'Oldest waitlisted entry wins',
    body: 'The backend queries waitlisted entries for that slot ordered by created_at ASC, id ASC. The single oldest entry is selected — no tie-breaking ambiguity.',
    code: 'ORDER BY created_at ASC, id ASC LIMIT 1',
  },
  {
    id: 'atomic',
    number: '03',
    title: 'Promotion is atomic',
    body: 'The status change from waitlisted to confirmed happens inside the same database transaction as the cancellation. No double-booking, no gap between cancel and promote.',
  },
  {
    id: 'no-cascade',
    number: '04',
    title: 'Cancelling waitlisted does nothing',
    body: 'If a waitlisted (not confirmed) reservation is cancelled, no promotion is triggered. The queue simply shrinks. The backend checks the cancelling entry\'s status before promoting.',
  },
]

export default function PromotionExplanation() {
  return (
    <section
      style={{
        background: 'var(--color-bg-muted)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
        borderTop: '1px solid var(--color-border)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="Backend behavior"
          title="How promotion works"
          description="Promotion from waitlisted to confirmed is handled entirely by the backend. The frontend does not perform any database operation."
          style={{ marginBottom: 'var(--space-12)' }}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))',
            gap: 'var(--space-6)',
          }}
        >
          {PROMOTION_STEPS.map((step) => (
            <div
              key={step.id}
              style={{
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--card-radius)',
                padding: 'var(--card-padding)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-3)',
              }}
            >
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'var(--text-xl)',
                  fontWeight: 700,
                  color: 'var(--waitlist-sunlight-gold)',
                  lineHeight: 1,
                }}
              >
                {step.number}
              </span>

              <h3
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'var(--text-base)',
                  fontWeight: 700,
                  color: 'var(--color-text-primary)',
                  margin: 0,
                  lineHeight: 1.3,
                }}
              >
                {step.title}
              </h3>

              <p
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-sm)',
                  color: 'var(--color-text-secondary)',
                  lineHeight: 1.6,
                  margin: 0,
                  flex: 1,
                }}
              >
                {step.body}
              </p>

              {step.code && (
                <span
                  style={{
                    display: 'inline-block',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    color: 'var(--color-text-secondary)',
                    background: 'var(--color-bg-muted)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '3px var(--space-2)',
                    marginTop: 'var(--space-1)',
                  }}
                >
                  {step.code}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
