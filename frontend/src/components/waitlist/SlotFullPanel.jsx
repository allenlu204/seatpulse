import { Card, CapacityMeter, StatusBadge, SectionHeader } from '../ui'

export default function SlotFullPanel({ restaurant, slot }) {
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
          eyebrow="Demo scenario"
          title="This slot is full"
          description="The confirmed seat count has reached slot capacity. Waitlisted reservations are tracked separately and do not count toward confirmed capacity."
          style={{ marginBottom: 'var(--space-10)' }}
        />

        <div style={{ maxWidth: '560px' }}>
          <Card>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>

              {/* Restaurant + slot identity */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 'var(--space-4)',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <p
                    style={{
                      fontFamily: 'var(--font-ui)',
                      fontSize: 'var(--text-xs)',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      color: 'var(--color-text-secondary)',
                      margin: '0 0 var(--space-1)',
                    }}
                  >
                    {restaurant.name} · {slot.serviceLabel}
                  </p>
                  <p
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 'var(--text-2xl)',
                      fontWeight: 700,
                      color: 'var(--color-text-primary)',
                      margin: 0,
                      lineHeight: 1.2,
                    }}
                  >
                    {slot.timeLabel}
                  </p>
                </div>
                <StatusBadge status="slot_full" />
              </div>

              {/* Confirmed capacity meter — confirmedCount / capacity only */}
              <div>
                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: 'var(--color-text-secondary)',
                    margin: '0 0 var(--space-3)',
                  }}
                >
                  Confirmed capacity
                </p>
                <CapacityMeter
                  capacity={slot.capacity}
                  confirmedCount={slot.confirmedCount}
                  showRatio
                />
              </div>

              {/* Waitlist count — displayed separately, never passed to CapacityMeter */}
              <div
                style={{
                  borderTop: '1px solid var(--color-border)',
                  paddingTop: 'var(--space-4)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-2)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 'var(--space-2)',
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
                      margin: 0,
                    }}
                  >
                    Waitlist entries (tracked separately)
                  </p>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 'var(--text-sm)',
                      fontWeight: 600,
                      color: 'var(--color-warning)',
                    }}
                  >
                    {slot.waitlistedCount} / {slot.waitlistCapacity}
                  </span>
                </div>

                {/* Waitlist fill bar — uses waitlistedCount / waitlistCapacity, separate from confirmed meter */}
                <div
                  style={{
                    width: '100%',
                    height: '6px',
                    borderRadius: 'var(--radius-pill)',
                    background: 'var(--color-border)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.round((slot.waitlistedCount / slot.waitlistCapacity) * 100)}%`,
                      height: '100%',
                      borderRadius: 'var(--radius-pill)',
                      background: 'var(--waitlist-sunlight-gold)',
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>

                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-xs)',
                    color: 'var(--color-text-secondary)',
                    margin: 0,
                    lineHeight: 1.5,
                  }}
                >
                  Waitlisted reservations do not count toward confirmed capacity.
                  The DB invariant confirmed_count ≤ capacity is maintained by the backend.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </section>
  )
}
