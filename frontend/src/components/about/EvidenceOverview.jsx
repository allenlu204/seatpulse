import { SectionHeader } from '../ui'
import { PYTEST_SUMMARY, DB_INVARIANT, EVIDENCE_CARDS } from '../../data/aboutEvidence'

function StatBlock({ value, label, color }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 'var(--space-2)',
        padding: 'var(--space-6) var(--space-8)',
        background: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--card-radius)',
        boxShadow: 'var(--shadow-sm)',
        minWidth: 0,
      }}
    >
      <span
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: 'var(--text-3xl)',
          fontWeight: 700,
          color,
          lineHeight: 1,
        }}
      >
        {value}
      </span>
      <span
        style={{
          fontFamily: 'var(--font-ui)',
          fontSize: 'var(--text-xs)',
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          color: 'var(--color-text-secondary)',
          textAlign: 'center',
        }}
      >
        {label}
      </span>
    </div>
  )
}

function EvidenceCard({ card }) {
  return (
    <div
      style={{
        background: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--card-radius)',
        boxShadow: 'var(--shadow-sm)',
        padding: 'var(--card-padding)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-3)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 'var(--text-xl)',
            fontWeight: 700,
            color: 'var(--color-primary)',
            lineHeight: 1,
          }}
        >
          {card.number}
        </span>
        {card.passed !== null ? (
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
              color: 'var(--color-success)',
              background: 'var(--color-success-bg)',
              border: '1px solid var(--badge-confirmed-border)',
              borderRadius: 'var(--radius-pill)',
              padding: '2px var(--space-3)',
              whiteSpace: 'nowrap',
            }}
          >
            {card.passed} passed
          </span>
        ) : (
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
              color: 'var(--color-text-secondary)',
              background: 'var(--color-bg-muted)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-pill)',
              padding: '2px var(--space-3)',
              whiteSpace: 'nowrap',
            }}
          >
            designed
          </span>
        )}
      </div>

      <h3
        style={{
          fontFamily: 'var(--font-ui)',
          fontSize: 'var(--text-base)',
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
          margin: 0,
          flex: 1,
        }}
      >
        {card.description}
      </p>

      <div
        style={{
          borderTop: '1px solid var(--color-border)',
          paddingTop: 'var(--space-3)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-2)',
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 'var(--text-xs)',
            color: 'var(--color-text-secondary)',
            background: 'var(--color-bg-muted)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-sm)',
            padding: '2px var(--space-2)',
            display: 'inline-block',
            wordBreak: 'break-all',
          }}
        >
          {card.file}
        </span>
        <p
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-xs)',
            color: 'var(--color-text-secondary)',
            margin: 0,
            lineHeight: 1.5,
          }}
        >
          {card.keyBehavior}
        </p>
        {card.jmeterNote && (
          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-xs)',
              color: 'var(--color-text-secondary)',
              margin: 0,
              opacity: 0.75,
              lineHeight: 1.5,
              fontStyle: 'italic',
            }}
          >
            Note: outcomes above are designed expectations from README. Actual run results
            Run outputs are expected under jmeter/results/ after executing the load test.
          </p>
        )}
      </div>
    </div>
  )
}

export default function EvidenceOverview() {
  return (
    <section
      style={{
        background: 'var(--color-bg-muted)',
        borderTop: '1px solid var(--color-border)',
        borderBottom: '1px solid var(--color-border)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="Correctness evidence"
          title="Engineering proof, not just demo polish."
          description="SeatPulse correctness is proven by a pytest integration suite running against a real PostgreSQL instance inside Docker, and verified by a DB invariant query that returns zero rows."
          style={{ marginBottom: 'var(--space-10)' }}
        />

        {/* Stats strip — numbers from README only */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))',
            gap: 'var(--space-4)',
            marginBottom: 'var(--space-12)',
          }}
        >
          <StatBlock
            value={String(PYTEST_SUMMARY.passed)}
            label="pytest passed"
            color="var(--color-success)"
          />
          <StatBlock
            value={String(PYTEST_SUMMARY.warnings)}
            label="warning"
            color="var(--color-warning)"
          />
          <StatBlock
            value={DB_INVARIANT.result}
            label="DB invariant violating rows"
            color="var(--color-success)"
          />
        </div>

        {/* pytest file breakdown */}
        <div
          style={{
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--card-radius)',
            padding: 'var(--card-padding)',
            marginBottom: 'var(--space-12)',
            overflowX: 'auto',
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
              margin: '0 0 var(--space-4)',
            }}
          >
            pytest output — current
          </p>
          {PYTEST_SUMMARY.files.map((f) => (
            <div
              key={f.name}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 'var(--space-4)',
                padding: 'var(--space-2) 0',
                borderBottom: '1px solid var(--color-border)',
                minWidth: 0,
              }}
            >
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-text-secondary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  flex: 1,
                  minWidth: 0,
                }}
              >
                tests/{f.name}
              </span>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 700,
                  color: 'var(--color-success)',
                  flexShrink: 0,
                }}
              >
                {f.passed} passed
              </span>
            </div>
          ))}
          <p
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 'var(--text-xs)',
              fontWeight: 700,
              color: 'var(--color-text-primary)',
              margin: 'var(--space-3) 0 0',
            }}
          >
            {PYTEST_SUMMARY.passed} passed, {PYTEST_SUMMARY.warnings} warning
          </p>
        </div>

        {/* 6 evidence cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))',
            gap: 'var(--space-6)',
          }}
        >
          {EVIDENCE_CARDS.map((card) => (
            <EvidenceCard key={card.id} card={card} />
          ))}
        </div>
      </div>
    </section>
  )
}
