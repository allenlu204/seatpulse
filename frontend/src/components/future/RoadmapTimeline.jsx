import { SectionHeader } from '../ui'
import RoadmapCard from './RoadmapCard'
import { ROADMAP_ITEMS } from '../../data/futureRoadmap'

export default function RoadmapTimeline() {
  return (
    <section
      style={{
        background: 'var(--future-section-bg)',
        borderBottom: '1px solid var(--future-card-border)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="Near-term extensions · All proposed or not started"
          title="Possible next steps."
          description="These are directions the project could move in — not commitments. Each card is clearly labeled with its current status. None of these items are implemented."
          style={{ marginBottom: 'var(--space-10)' }}
        />

        {/* Status legend */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 'var(--space-4)',
            marginBottom: 'var(--space-8)',
          }}
        >
          {[
            { label: 'Proposed', color: 'var(--color-warning)', bg: 'var(--color-warning-bg)', border: '1px solid #D4A96A' },
            { label: 'Planned', color: 'var(--color-primary)', bg: 'rgba(224, 123, 57, 0.08)', border: '1px solid var(--future-card-border)' },
            { label: 'Not started', color: 'var(--color-text-secondary)', bg: 'var(--color-bg-muted)', border: '1px solid var(--color-border)' },
          ].map(({ label, color, bg, border }) => (
            <div
              key={label}
              style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}
            >
              <span
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 600,
                  color,
                  background: bg,
                  border,
                  borderRadius: 'var(--radius-pill)',
                  padding: '2px var(--space-3)',
                }}
              >
                {label}
              </span>
              <span
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                = not implemented
              </span>
            </div>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))',
            gap: 'var(--space-6)',
          }}
        >
          {ROADMAP_ITEMS.map((item) => (
            <RoadmapCard key={item.id} item={item} />
          ))}
        </div>
      </div>
    </section>
  )
}
