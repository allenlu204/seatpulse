import { SectionHeader } from '../ui'
import { CORRECTNESS_PRINCIPLES } from '../../data/aboutEvidence'

export default function CorrectnessPrincipleGrid() {
  return (
    <section
      style={{
        background: 'var(--color-bg)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
        borderBottom: '1px solid var(--color-border)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="Design principles"
          title="Four correctness guarantees."
          description="Each guarantee is enforced by the backend service layer and verified by the pytest integration suite. The frontend displays them — it does not enforce them."
          style={{ marginBottom: 'var(--space-12)' }}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))',
            gap: 'var(--space-6)',
          }}
        >
          {CORRECTNESS_PRINCIPLES.map((p) => (
            <div
              key={p.id}
              style={{
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--card-radius)',
                boxShadow: 'var(--shadow-sm)',
                padding: 'var(--card-padding)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-4)',
              }}
            >
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'var(--text-xl)',
                  fontWeight: 700,
                  color: 'var(--color-primary)',
                  lineHeight: 1,
                }}
              >
                {p.number}
              </span>

              <div>
                <h3
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-lg)',
                    fontWeight: 700,
                    color: 'var(--color-text-primary)',
                    margin: '0 0 var(--space-3)',
                    lineHeight: 1.25,
                  }}
                >
                  {p.title}
                </h3>
                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-sm)',
                    color: 'var(--color-text-secondary)',
                    lineHeight: 1.65,
                    margin: 0,
                  }}
                >
                  {p.body}
                </p>
              </div>

              <div
                style={{
                  marginTop: 'auto',
                  borderTop: '1px solid var(--color-border)',
                  paddingTop: 'var(--space-4)',
                }}
              >
                <span
                  style={{
                    display: 'block',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    color: 'var(--color-text-secondary)',
                    background: 'var(--color-bg-muted)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '4px var(--space-3)',
                    lineHeight: 1.5,
                    wordBreak: 'break-word',
                  }}
                >
                  {p.code}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
