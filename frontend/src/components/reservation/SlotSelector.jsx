import { Card, CapacityMeter, SectionHeader } from '../ui'

/**
 * Three-state slot rendering (API-SLOT-02). States are read directly from
 * the backend-sourced (or mock-fixture) booleans canReserve / canJoinWaitlist
 * / isWaitlistFull — never recomputed from raw counts here.
 *
 * State A — canReserve:        normal appearance, clickable, orange outline when selected.
 * State B — canJoinWaitlist:   diagonal line, remains clickable, Chinese "full/waitlist" label.
 * State C — isWaitlistFull:    entire cell white, disabled, "候補已滿", cannot be selected.
 *
 * Each state carries a text label — color (the diagonal line, the white
 * background) is a supporting cue only, never the sole indicator.
 */

const STATE_B_LABEL = '已滿・開放候補'
const STATE_C_LABEL = '候補已滿'

// Diagonal line, lower-left to upper-right, drawn with a CSS gradient —
// no image asset, no animation library.
const DIAGONAL_LINE_BACKGROUND =
  'linear-gradient(to top right, transparent calc(50% - 1px), var(--color-border-strong) calc(50% - 1px), var(--color-border-strong) calc(50% + 1px), transparent calc(50% + 1px))'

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
          const isStateC = Boolean(slot.isWaitlistFull)
          const isStateB = !isStateC && Boolean(slot.canJoinWaitlist)
          // Defense in depth: a State-C slot can never render as selected,
          // even if selectedSlotId is stale from before a data refresh.
          const isSelected = !isStateC && slot.id === selectedSlotId

          return (
            <div
              key={slot.id}
              role="button"
              tabIndex={isStateC ? -1 : 0}
              aria-pressed={isSelected}
              aria-disabled={isStateC}
              aria-label={
                isStateC
                  ? `${slot.serviceLabel} ${slot.timeLabel}，${STATE_C_LABEL}`
                  : undefined
              }
              onClick={() => { if (!isStateC) onSelect(slot.id) }}
              onKeyDown={(e) => {
                if (isStateC) return
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(slot.id)
                }
              }}
              style={{
                cursor: isStateC ? 'not-allowed' : 'pointer',
                borderRadius: 'var(--card-radius)',
                pointerEvents: isStateC ? 'none' : 'auto',
              }}
            >
              <Card
                style={{
                  height: '100%',
                  background: isStateC ? 'var(--color-surface)' : undefined,
                  backgroundImage: isStateB ? DIAGONAL_LINE_BACKGROUND : undefined,
                  border: isSelected
                    ? '2px solid var(--color-primary)'
                    : '1px solid var(--color-border)',
                  transition: 'border-color 0.15s',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', height: '100%' }}>

                  {/* ── Time header + state label ── */}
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

                    {(isStateB || isStateC) && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          height: '24px',
                          padding: '0 10px',
                          borderRadius: 'var(--radius-pill)',
                          background: isStateC ? 'var(--color-surface)' : 'var(--color-warning-bg)',
                          color: isStateC ? 'var(--color-danger)' : 'var(--color-warning)',
                          border: `1px solid ${isStateC ? 'var(--color-border-strong)' : 'var(--badge-waitlisted-border)'}`,
                          fontSize: 'var(--text-xs)',
                          fontWeight: 600,
                          fontFamily: 'var(--font-ui)',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        {isStateC ? STATE_C_LABEL : STATE_B_LABEL}
                      </span>
                    )}
                  </div>

                  {/* ── Capacity info — real confirmed count in both mock and live mode ── */}
                  <CapacityMeter
                    capacity={slot.capacity}
                    confirmedCount={slot.confirmedCount}
                    showRatio
                  />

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
