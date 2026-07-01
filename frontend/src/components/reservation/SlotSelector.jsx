import { Card, CapacityMeter, StatusBadge, SectionHeader } from '../ui'

/**
 * Inline token-based labels for states that don't have a matching StatusBadge status.
 * StatusBadge is only used for slot_full and waitlist_full.
 * live_unknown: backend does not expose confirmed_count — availability is
 * determined at reservation create time.
 */
const INLINE_LABEL = {
  available: {
    text: 'Seats available',
    color: 'var(--color-success)',
    bg: 'var(--color-success-bg)',
    border: 'var(--badge-confirmed-border)',
  },
  full_waitlist_available: {
    text: 'Full · Waitlist open',
    color: 'var(--color-warning)',
    bg: 'var(--color-warning-bg)',
    border: 'var(--badge-waitlisted-border)',
  },
  live_unknown: {
    text: 'Availability checked at booking',
    color: 'var(--color-text-secondary)',
    bg: 'var(--color-bg-muted)',
    border: 'var(--color-border)',
  },
}

export default function SlotSelector({ slots, selectedSlotId, onSelect }) {
  if (!slots.length) return null

  return (
    <div>
      <SectionHeader
        eyebrow="Step 2 of 3"
        title="Select a time slot"
        description="Each slot shows its confirmed seat count. Select one with available seats, or choose a slot with waitlist availability to join the queue."
        style={{ marginBottom: 'var(--space-10)' }}
      />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))',
          gap: 'var(--space-5)',
        }}
      >
        {slots.map((slot) => {
          const isSelected = slot.id === selectedSlotId
          const inlineLabel = INLINE_LABEL[slot.displayState]

          return (
            <div
              key={slot.id}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              onClick={() => onSelect(slot.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(slot.id)
                }
              }}
              style={{ cursor: 'pointer', borderRadius: 'var(--card-radius)' }}
            >
              <Card
                style={{
                  height: '100%',
                  border: isSelected
                    ? '2px solid var(--color-primary)'
                    : '1px solid var(--color-border)',
                  transition: 'border-color 0.15s',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', height: '100%' }}>

                  {/* ── Time header + state badge ── */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 'var(--space-3)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <p
                        style={{
                          fontFamily: 'var(--font-ui)',
                          fontSize: 'var(--text-xs)',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                          color: 'var(--color-text-secondary)',
                          margin: '0 0 var(--space-1)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {slot.serviceLabel}
                      </p>
                      <p
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontSize: 'var(--text-xl)',
                          fontWeight: 700,
                          color: 'var(--color-text-primary)',
                          margin: 0,
                          lineHeight: 1.2,
                        }}
                      >
                        {slot.timeLabel}
                      </p>
                    </div>

                    {/* StatusBadge for slot_full / waitlist_full; inline label for others */}
                    {inlineLabel ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          height: '24px',
                          padding: '0 10px',
                          borderRadius: 'var(--radius-pill)',
                          background: inlineLabel.bg,
                          color: inlineLabel.color,
                          border: `1px solid ${inlineLabel.border}`,
                          fontSize: 'var(--text-xs)',
                          fontWeight: 600,
                          fontFamily: 'var(--font-ui)',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        {inlineLabel.text}
                      </span>
                    ) : (
                      <StatusBadge
                        status={
                          slot.displayState === 'full_no_waitlist'
                            ? 'slot_full'
                            : 'waitlist_full'
                        }
                      />
                    )}
                  </div>

                  {/* ── Capacity / availability info ── */}
                  {slot.displayState === 'live_unknown' ? (
                    <p
                      style={{
                        fontFamily: 'var(--font-ui)',
                        fontSize: 'var(--text-xs)',
                        color: 'var(--color-text-secondary)',
                        margin: 0,
                      }}
                    >
                      Capacity: {slot.capacity} seats
                    </p>
                  ) : (
                    <>
                      <CapacityMeter
                        capacity={slot.capacity}
                        confirmedCount={slot.confirmedCount}
                        showRatio
                      />

                      <div
                        style={{
                          paddingTop: 'var(--space-3)',
                          borderTop: '1px solid var(--color-border)',
                        }}
                      >
                        {slot.waitlistCapacity > 0 ? (
                          <p
                            style={{
                              fontFamily: 'var(--font-ui)',
                              fontSize: 'var(--text-xs)',
                              color: 'var(--color-text-secondary)',
                              margin: 0,
                            }}
                          >
                            Waitlist: {slot.waitlistedCount} / {slot.waitlistCapacity} entries
                          </p>
                        ) : (
                          <p
                            style={{
                              fontFamily: 'var(--font-ui)',
                              fontSize: 'var(--text-xs)',
                              color: 'var(--color-text-secondary)',
                              margin: 0,
                            }}
                          >
                            No waitlist for this slot
                          </p>
                        )}
                      </div>
                    </>
                  )}

                  {/* ── Selected indicator ── */}
                  {isSelected && (
                    <p
                      style={{
                        fontFamily: 'var(--font-ui)',
                        fontSize: 'var(--text-xs)',
                        fontWeight: 600,
                        color: 'var(--color-primary)',
                        margin: 0,
                      }}
                    >
                      Selected ✓
                    </p>
                  )}
                </div>
              </Card>
            </div>
          )
        })}
      </div>
    </div>
  )
}
