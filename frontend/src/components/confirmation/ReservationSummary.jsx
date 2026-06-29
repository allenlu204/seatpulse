import { Card, CapacityMeter, SectionHeader, Select } from '../ui'
import { SCENARIO_OPTIONS } from '../../data/mockConfirmation'

export default function ReservationSummary({
  restaurant,
  slot,
  detail,
  scenario,
  onScenarioChange,
}) {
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
          eyebrow="Step 1 of 2"
          title="Reservation summary"
          description="Select a demo scenario to see how each slot state maps to a backend reservation outcome. The summary updates to reflect the chosen slot."
          style={{ marginBottom: 'var(--space-8)' }}
        />

        {/* Scenario selector */}
        <div style={{ maxWidth: 'var(--form-max-width)', marginBottom: 'var(--space-8)' }}>
          <Select
            id="confirmation-scenario"
            label="Demo outcome scenario"
            value={scenario}
            onChange={(e) => onScenarioChange(e.target.value)}
            options={SCENARIO_OPTIONS}
            helperText="Each scenario maps to a real slot state and backend response."
          />
        </div>

        {/* Summary card */}
        <div style={{ maxWidth: '560px' }}>
          <Card>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>

              {/* Restaurant + slot identity */}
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
                  Restaurant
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
                  {restaurant.name}
                </p>
              </div>

              {/* Slot time + service */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(160px, 100%), 1fr))',
                  gap: 'var(--space-4)',
                }}
              >
                <div>
                  <p style={labelStyle}>Slot</p>
                  <p style={valueStyle}>{slot.serviceLabel}</p>
                </div>
                <div>
                  <p style={labelStyle}>Time</p>
                  <p style={valueStyle}>{slot.timeLabel}</p>
                </div>
                <div>
                  <p style={labelStyle}>Party size</p>
                  <p style={valueStyle}>
                    {detail.partySize} {detail.partySize === 1 ? 'guest' : 'guests'}
                  </p>
                </div>
              </div>

              {/* Capacity section — confirmed count only, never waitlisted */}
              <div
                style={{
                  borderTop: '1px solid var(--color-border)',
                  paddingTop: 'var(--space-4)',
                }}
              >
                <p style={{ ...labelStyle, marginBottom: 'var(--space-3)' }}>
                  Confirmed capacity
                </p>
                <CapacityMeter
                  capacity={slot.capacity}
                  confirmedCount={slot.confirmedCount}
                  showRatio
                />

                {/* Waitlist count shown SEPARATELY — never counted toward CapacityMeter */}
                {slot.waitlistCapacity > 0 && (
                  <div
                    style={{
                      marginTop: 'var(--space-3)',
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
                        color: 'var(--color-text-secondary)',
                        margin: 0,
                      }}
                    >
                      Waitlist entries (tracked separately, not counted above)
                    </p>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 'var(--text-xs)',
                        fontWeight: 600,
                        color:
                          slot.waitlistedCount >= slot.waitlistCapacity
                            ? 'var(--color-danger)'
                            : 'var(--color-warning)',
                      }}
                    >
                      {slot.waitlistedCount} / {slot.waitlistCapacity}
                    </span>
                  </div>
                )}
              </div>

              {/* Scenario hint */}
              <div
                style={{
                  borderTop: '1px solid var(--color-border)',
                  paddingTop: 'var(--space-3)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-2)',
                }}
              >
                <span
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-xs)',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  Scenario result:
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 600,
                    color: 'var(--color-text-primary)',
                    background: 'var(--color-bg-muted)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '2px var(--space-2)',
                  }}
                >
                  {detail.badgeStatus}
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </section>
  )
}

const labelStyle = {
  fontFamily: 'var(--font-ui)',
  fontSize: 'var(--text-xs)',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  color: 'var(--color-text-secondary)',
  margin: '0 0 2px',
}

const valueStyle = {
  fontFamily: 'var(--font-ui)',
  fontSize: 'var(--text-sm)',
  fontWeight: 500,
  color: 'var(--color-text-primary)',
  margin: 0,
}
