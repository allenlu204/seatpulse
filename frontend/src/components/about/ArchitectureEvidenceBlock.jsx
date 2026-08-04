import { SectionHeader } from '../ui'
import { DB_INVARIANT } from '../../data/aboutEvidence'

function PipelineBox({ label, sublabel, bg, dark, accent, mono }) {
  return (
    <div
      style={{
        background: bg,
        border: accent
          ? `2px solid ${accent}`
          : '1px solid var(--color-border)',
        borderRadius: 'var(--radius-lg)',
        padding: 'var(--space-5) var(--space-6)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-2)',
        minWidth: 0,
      }}
    >
      <span
        style={{
          fontFamily: mono ? 'var(--font-mono)' : 'var(--font-ui)',
          fontSize: 'var(--text-sm)',
          fontWeight: 700,
          color: dark ? 'var(--color-text-inverse)' : 'var(--color-text-primary)',
          lineHeight: 1.3,
        }}
      >
        {label}
      </span>
      {sublabel && (
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 'var(--text-xs)',
            color: dark
              ? 'rgba(255,255,255,0.6)'
              : 'var(--color-text-secondary)',
            lineHeight: 1.4,
          }}
        >
          {sublabel}
        </span>
      )}
    </div>
  )
}

function Arrow({ vertical }) {
  return (
    <div
      aria-hidden="true"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        color: 'var(--color-border)',
        fontSize: 'var(--text-lg)',
        fontWeight: 300,
        lineHeight: 1,
        padding: vertical ? 'var(--space-1) 0' : '0 var(--space-1)',
      }}
    >
      {vertical ? '↓' : '→'}
    </div>
  )
}

export default function ArchitectureEvidenceBlock() {
  return (
    <section
      style={{
        background: 'var(--color-bg-muted)',
        borderBottom: '1px solid var(--color-border)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="System model"
          title="How the system works."
          description="CSS-only representation of the SeatPulse pipeline. The source of correctness is the PostgreSQL transaction boundary — not the frontend demo layer."
          style={{ marginBottom: 'var(--space-12)' }}
        />

        {/* Pipeline diagram — desktop horizontal, mobile vertical */}
        <div
          style={{
            maxWidth: '860px',
            marginBottom: 'var(--space-12)',
          }}
        >
          {/* Row 1: Frontend → API → DB */}
          <div
            style={{
              display: 'flex',
              alignItems: 'stretch',
              gap: 'var(--space-2)',
              flexWrap: 'wrap',
            }}
            className="arch-pipeline-row"
          >
            <div style={{ flex: '1 1 180px', minWidth: 0 }}>
              <PipelineBox
                label="React demo console"
                sublabel="SeatPulse frontend · live reservation, waitlist, and confirmation flows"
                bg="var(--color-bg)"
              />
            </div>
            <Arrow />
            <div style={{ flex: '1 1 200px', minWidth: 0 }}>
              <PipelineBox
                label="FastAPI service layer"
                sublabel="Python · HTTP API · reservation service"
                bg="var(--color-surface)"
              />
            </div>
            <Arrow />
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <PipelineBox
                label="PostgreSQL"
                sublabel="SELECT … FOR UPDATE on restaurant_slots"
                bg="var(--color-secondary)"
                dark
                accent="var(--color-primary)"
              />
            </div>
          </div>

          {/* Row 2: evidence below DB */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              marginTop: 'var(--space-2)',
              marginBottom: 'var(--space-2)',
            }}
          >
            <Arrow vertical />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'stretch',
              gap: 'var(--space-4)',
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
            }}
            className="arch-evidence-row"
          >
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <PipelineBox
                label="pytest integration suite"
                sublabel="Automated regression suite · real PostgreSQL in Docker"
                bg="var(--color-success-bg)"
                accent="var(--badge-confirmed-border)"
              />
            </div>
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <PipelineBox
                label="JMeter load test"
                sublabel="Scenario A + B — designed expected outcomes"
                bg="var(--color-bg)"
              />
            </div>
          </div>
        </div>

        {/* DB invariant query block */}
        <div
          style={{
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--card-radius)',
            overflow: 'hidden',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div
            style={{
              background: 'var(--color-secondary)',
              padding: 'var(--space-3) var(--space-6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 'var(--space-4)',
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
                color: 'var(--color-text-inverse)',
              }}
            >
              {DB_INVARIANT.label}
            </span>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 'var(--text-sm)',
                fontWeight: 700,
                color: 'var(--color-success)',
                background: 'var(--color-success-bg)',
                border: '1px solid var(--badge-confirmed-border)',
                borderRadius: 'var(--radius-pill)',
                padding: '2px var(--space-3)',
              }}
            >
              {DB_INVARIANT.result}
            </span>
          </div>

          <div style={{ padding: 'var(--card-padding)', overflowX: 'auto' }}>
            <pre
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '13px',
                color: 'var(--color-text-primary)',
                margin: 0,
                lineHeight: 1.6,
                whiteSpace: 'pre',
              }}
            >
              {DB_INVARIANT.query}
            </pre>
          </div>

          <div
            style={{
              padding: 'var(--space-4) var(--card-padding)',
              borderTop: '1px solid var(--color-border)',
              background: 'var(--color-bg-muted)',
            }}
          >
            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-sm)',
                color: 'var(--color-text-secondary)',
                margin: 0,
                lineHeight: 1.5,
              }}
            >
              {DB_INVARIANT.meaning}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
