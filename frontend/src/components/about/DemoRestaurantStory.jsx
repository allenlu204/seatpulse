import { SectionHeader, CapacityMeter } from '../ui'
import { mockRestaurants } from '../../data/mockRestaurants'
import { mockSlots } from '../../data/mockSlots'
import { DEMO_SLOT_MAP } from '../../data/aboutEvidence'

const STATE_LABEL = {
  available:              { text: 'Available',         color: 'var(--color-success)' },
  full_waitlist_available:{ text: 'Full · Waitlist open', color: 'var(--color-warning)' },
  full_no_waitlist:       { text: 'Full · Waitlist off',  color: 'var(--color-danger)' },
  waitlist_full:          { text: 'Waitlist full',     color: 'var(--color-danger)' },
}

export default function DemoRestaurantStory() {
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
          eyebrow="Demo capacity scenarios"
          title="Three fictional restaurants, three slot states."
          description="These are not real restaurants and not marketplace listings. They exist to demonstrate distinct slot capacity states and the reservation behaviors each triggers in the backend."
          style={{ marginBottom: 'var(--space-10)' }}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))',
            gap: 'var(--space-6)',
          }}
        >
          {mockRestaurants.map((restaurant) => {
            const slotConfig = DEMO_SLOT_MAP[restaurant.id]
            const slot = slotConfig ? mockSlots.find((s) => s.id === slotConfig.slotId) : null
            const stateInfo = slot ? STATE_LABEL[slot.displayState] : null

            return (
              <div
                key={restaurant.id}
                style={{
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--card-radius)',
                  boxShadow: 'var(--shadow-sm)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {/* Concept color band */}
                <div
                  style={{
                    height: '6px',
                    background:
                      restaurant.tone === 'sage' ? 'var(--confirmation-sage)' :
                      restaurant.tone === 'wood' ? 'var(--waitlist-sunlight-gold)' :
                      'var(--future-sky-blue)',
                  }}
                />

                <div
                  style={{
                    padding: 'var(--card-padding)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-4)',
                    flex: 1,
                  }}
                >
                  {/* Header */}
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 'var(--space-3)',
                        marginBottom: 'var(--space-2)',
                        flexWrap: 'wrap',
                      }}
                    >
                      <h3
                        style={{
                          fontFamily: 'var(--font-ui)',
                          fontSize: 'var(--text-lg)',
                          fontWeight: 700,
                          color: 'var(--color-text-primary)',
                          margin: 0,
                          lineHeight: 1.2,
                        }}
                      >
                        {restaurant.name}
                      </h3>
                      {stateInfo && (
                        <span
                          style={{
                            fontFamily: 'var(--font-ui)',
                            fontSize: 'var(--text-xs)',
                            fontWeight: 600,
                            color: stateInfo.color,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {stateInfo.text}
                        </span>
                      )}
                    </div>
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
                      {restaurant.concept}
                    </p>
                  </div>

                  {/* Description — framed as demo scenario */}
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
                    {restaurant.description}
                  </p>

                  {/* Slot + capacity section */}
                  {slot && (
                    <div
                      style={{
                        borderTop: '1px solid var(--color-border)',
                        paddingTop: 'var(--space-4)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 'var(--space-3)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 'var(--space-2)',
                        }}
                      >
                        <span
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: 'var(--text-xs)',
                            color: 'var(--color-text-secondary)',
                          }}
                        >
                          {slot.serviceLabel} · {slot.timeLabel}
                        </span>
                      </div>

                      {/* CapacityMeter — confirmedCount / capacity ONLY, never waitlistedCount */}
                      <CapacityMeter
                        capacity={slot.capacity}
                        confirmedCount={slot.confirmedCount}
                        showRatio
                      />

                      {/* Waitlisted count shown separately, not in meter */}
                      {slot.waitlistedCount > 0 && (
                        <p
                          style={{
                            fontFamily: 'var(--font-ui)',
                            fontSize: 'var(--text-xs)',
                            color: 'var(--color-text-secondary)',
                            margin: 0,
                            lineHeight: 1.5,
                          }}
                        >
                          Waitlist: {slot.waitlistedCount} / {slot.waitlistCapacity} entries
                          (tracked separately, not counted above)
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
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
          CapacityMeter reflects confirmed reservations only — waitlisted entries are tracked
          separately and do not count toward slot capacity. This mirrors the backend invariant:
          confirmed_count ≤ capacity.
        </p>
      </div>
    </section>
  )
}
