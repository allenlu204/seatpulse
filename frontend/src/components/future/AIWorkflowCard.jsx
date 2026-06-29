import { SectionHeader } from '../ui'
import { AI_WORKFLOW_ITEMS } from '../../data/futureRoadmap'

export default function AIWorkflowCard() {
  return (
    <section
      style={{
        background: 'var(--color-bg)',
        borderBottom: '1px solid var(--color-border)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="AI-assisted engineering · Future exploration only"
          title="Spec-driven development as a workflow."
          description="This project was built using a prompt-based implementation discipline. The practices described here are observations from that process — not implemented tooling in this codebase."
          style={{ marginBottom: 'var(--space-10)' }}
        />

        {/* Explicit disclaimer */}
        <div
          style={{
            background: 'var(--color-warning-bg)',
            border: '1px solid #D4A96A',
            borderLeft: '4px solid var(--future-sunlight-gold)',
            borderRadius: 'var(--card-radius)',
            padding: 'var(--space-5) var(--space-6)',
            marginBottom: 'var(--space-10)',
            display: 'flex',
            gap: 'var(--space-3)',
            alignItems: 'flex-start',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 18,
              height: 18,
              borderRadius: '50%',
              background: 'var(--color-warning)',
              color: 'var(--color-surface)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 11,
              fontWeight: 700,
              flexShrink: 0,
              marginTop: 2,
            }}
          >
            !
          </span>
          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-sm)',
              color: 'var(--color-text-primary)',
              margin: 0,
              lineHeight: 1.6,
            }}
          >
            <strong>This is future exploration only.</strong>{' '}
            MCP, plugins, hooks, skills, and subagents are not implemented in this project.
            The items below describe a workflow discipline and possible future directions —
            not features that exist in SeatPulse today.
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))',
            gap: 'var(--space-5)',
          }}
        >
          {AI_WORKFLOW_ITEMS.map((item) => (
            <div
              key={item.id}
              style={{
                background: item.isFuture ? 'var(--color-bg-muted)' : 'var(--color-surface)',
                border: item.isFuture
                  ? '1px dashed var(--color-border)'
                  : '1px solid var(--color-border)',
                borderRadius: 'var(--card-radius)',
                padding: 'var(--space-5)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-3)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 'var(--space-2)',
                  flexWrap: 'wrap',
                }}
              >
                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-sm)',
                    fontWeight: 700,
                    color: item.isFuture
                      ? 'var(--color-text-secondary)'
                      : 'var(--color-text-primary)',
                    margin: 0,
                    lineHeight: 1.3,
                  }}
                >
                  {item.label}
                </p>
                {item.isFuture && (
                  <span
                    style={{
                      fontFamily: 'var(--font-ui)',
                      fontSize: 'var(--text-xs)',
                      fontWeight: 600,
                      color: 'var(--color-text-secondary)',
                      background: 'var(--color-bg-muted)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-pill)',
                      padding: '2px var(--space-2)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Not started
                  </span>
                )}
              </div>
              <p
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-text-secondary)',
                  margin: 0,
                  lineHeight: 1.6,
                  fontStyle: item.isFuture ? 'italic' : 'normal',
                }}
              >
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
