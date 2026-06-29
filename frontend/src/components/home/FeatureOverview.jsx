import { Link } from 'react-router-dom'
import { SectionHeader } from '../ui'

const STEPS = [
  {
    number: '01',
    label: 'Reservation',
    route: '/reservation',
    description:
      'Pick a restaurant and time slot. Submit triggers the anti-oversell transaction — slot lock acquired, duplicate check, confirmed count verified, then insert.',
  },
  {
    number: '02',
    label: 'Waitlist',
    route: '/waitlist',
    description:
      'When a slot is full, join the waitlist. The engine records your position; FIFO promotion fires automatically when a confirmed seat is released.',
  },
  {
    number: '03',
    label: 'Confirmation',
    route: '/confirmation',
    description:
      'Review your reservation result. Confirmed and waitlisted are reservation statuses; slot_full and waitlist_full are create outcomes returned when no reservation is created.',
  },
  {
    number: '04',
    label: 'Evidence',
    route: '/about',
    description:
      'The invariant check — confirmed_count ≤ capacity for every slot — must return zero violations. The About page documents the test evidence and DB invariant result that support the backend correctness story.',
  },
]

export default function FeatureOverview() {
  return (
    <section
      style={{
        background: 'var(--color-bg-muted)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
        borderTop: '1px solid var(--color-border)',
        borderBottom: '1px solid var(--color-border)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="How it works"
          title="Reserve, waitlist, confirm, verify"
          description="The complete reservation flow — from seat selection through confirmation — backed by the correctness guarantees documented in the evidence section."
          align="center"
          style={{ marginBottom: 'var(--space-12)', maxWidth: '560px', marginInline: 'auto' }}
        />

        <ol
          style={{
            listStyle: 'none',
            padding: 0,
            margin: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))',
            gap: 'var(--space-8)',
            counterReset: 'steps',
          }}
        >
          {STEPS.map((step) => (
            <li
              key={step.number}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-3)',
              }}
            >
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'var(--text-2xl)',
                  fontWeight: 700,
                  color: 'var(--color-primary)',
                  lineHeight: 1,
                }}
              >
                {step.number}
              </span>

              <h3
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'var(--text-xl)',
                  fontWeight: 700,
                  color: 'var(--color-text-primary)',
                  margin: 0,
                }}
              >
                {step.label}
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
                {step.description}
              </p>

              <Link
                to={step.route}
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-sm)',
                  fontWeight: 600,
                  color: 'var(--color-primary)',
                  textDecoration: 'none',
                  marginTop: 'var(--space-3)',
                }}
              >
                Go to {step.label} →
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
