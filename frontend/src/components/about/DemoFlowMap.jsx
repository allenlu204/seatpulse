import { SectionHeader } from '../ui'
import { DEMO_FLOW_PAGES } from '../../data/aboutEvidence'

export default function DemoFlowMap() {
  return (
    <section
      style={{
        background: 'var(--color-bg-muted)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
        borderBottom: '1px solid var(--color-border)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="Demo console"
          title="Six pages, one correctness story."
          description="Each page in the demo console corresponds to a distinct phase of the reservation and waitlist flow. Reservation, Waitlist, and Confirmation connect to the live backend; the remaining pages are presentational."
          style={{ marginBottom: 'var(--space-10)' }}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))',
            gap: 'var(--space-5)',
          }}
        >
          {DEMO_FLOW_PAGES.map((page, index) => (
            <a
              key={page.id}
              href={page.route}
              style={{
                display: 'block',
                background: 'var(--color-surface)',
                border: page.id === 'about'
                  ? '2px solid var(--color-primary)'
                  : '1px solid var(--color-border)',
                borderRadius: 'var(--card-radius)',
                padding: 'var(--card-padding)',
                textDecoration: 'none',
                transition: 'box-shadow 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow = 'var(--shadow-lg)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow = 'none'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-3)',
                  marginBottom: 'var(--space-3)',
                }}
              >
                {/* Step number */}
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 700,
                    color: page.id === 'about' ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                    background: page.id === 'about' ? 'var(--color-bg-muted)' : 'var(--color-bg-muted)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '1px var(--space-2)',
                    flexShrink: 0,
                  }}
                >
                  {String(index + 1).padStart(2, '0')}
                </span>

                {/* Route badge */}
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 'var(--text-xs)',
                    color: 'var(--color-text-secondary)',
                    background: 'var(--color-bg-muted)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '1px var(--space-2)',
                  }}
                >
                  {page.route}
                </span>
              </div>

              <h3
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-base)',
                  fontWeight: 700,
                  color: page.id === 'about' ? 'var(--color-primary)' : 'var(--color-text-primary)',
                  margin: '0 0 var(--space-3)',
                  lineHeight: 1.25,
                }}
              >
                {page.label}
                {page.id === 'about' && (
                  <span
                    style={{
                      marginLeft: 'var(--space-2)',
                      fontFamily: 'var(--font-ui)',
                      fontSize: 'var(--text-xs)',
                      fontWeight: 400,
                      color: 'var(--color-text-secondary)',
                      fontStyle: 'italic',
                    }}
                  >
                    (this page)
                  </span>
                )}
              </h3>

              <p
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-sm)',
                  color: 'var(--color-text-secondary)',
                  lineHeight: 1.6,
                  margin: 0,
                }}
              >
                {page.description}
              </p>
            </a>
          ))}
        </div>

        <p
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-xs)',
            color: 'var(--color-text-secondary)',
            margin: 'var(--space-6) 0 0',
            lineHeight: 1.5,
          }}
        >
          Reservation, Waitlist, and Confirmation connect to the live backend end-to-end; other
          pages are presentational. The Future page describes planned directions only — no
          roadmap item should be interpreted as implemented.
        </p>
      </div>
    </section>
  )
}
