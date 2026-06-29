import { Link } from 'react-router-dom'
import { Card, CapacityMeter } from '../ui'
import { mockRestaurants } from '../../data/mockRestaurants'
import SectionHeader from '../ui/SectionHeader'

const TONE_BG = {
  sage: 'var(--venue-sage-gradient)',
  wood: 'var(--venue-wood-gradient)',
  sky:  'var(--venue-sky-gradient)',
}

export default function DemoRestaurantGrid() {
  return (
    <section
      style={{
        background: 'var(--color-bg-muted)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="Available venues"
          title="Choose a venue to reserve"
          description="Three sample venues, each in a different capacity state. Pick one to start a reservation — the backend correctness rules apply regardless of which you choose."
          align="center"
          style={{ marginBottom: 'var(--space-12)', maxWidth: '600px', marginInline: 'auto' }}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))',
            gap: 'var(--space-6)',
          }}
        >
          {mockRestaurants.map((r) => (
            <Card
              key={r.id}
              media={
                <div
                  aria-hidden="true"
                  style={{
                    height: '176px',
                    background: TONE_BG[r.tone] ?? 'var(--color-bg-muted)',
                    position: 'relative',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'flex-end',
                    padding: 'var(--space-3) var(--space-4)',
                  }}
                >
                  {/* Subtle bottom shadow for legibility */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'linear-gradient(to bottom, transparent 45%, rgba(0,0,0,0.18) 100%)',
                      pointerEvents: 'none',
                    }}
                  />
                  <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span
                      style={{
                        fontFamily: 'var(--font-ui)',
                        fontSize: 'var(--text-xs)',
                        fontWeight: 600,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        color: 'var(--color-secondary)',
                        background: 'rgba(255,255,255,0.82)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '2px 8px',
                        alignSelf: 'flex-start',
                      }}
                    >
                      {r.concept}
                    </span>
                    {r.ambiance && (
                      <span
                        style={{
                          fontFamily: 'var(--font-ui)',
                          fontSize: '11px',
                          color: 'rgba(255,255,255,0.92)',
                          letterSpacing: '0.02em',
                        }}
                      >
                        {r.ambiance}
                      </span>
                    )}
                  </div>
                </div>
              }
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                <h3
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 'var(--text-xl)',
                    fontWeight: 700,
                    color: 'var(--color-text-primary)',
                    margin: 0,
                  }}
                >
                  {r.name}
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
                  {r.description}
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
                  <p
                    style={{
                      fontFamily: 'var(--font-ui)',
                      fontSize: 'var(--text-xs)',
                      color: 'var(--color-text-secondary)',
                      margin: 0,
                    }}
                  >
                    {r.slotLabel}
                  </p>
                  <CapacityMeter
                    capacity={r.capacity}
                    confirmedCount={r.confirmedCount}
                    showRatio
                  />
                </div>

                <Link
                  to={r.href}
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-sm)',
                    fontWeight: 600,
                    color: 'var(--color-primary)',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 'var(--space-1)',
                    marginTop: 'var(--space-1)',
                  }}
                >
                  Reserve a seat →
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}
