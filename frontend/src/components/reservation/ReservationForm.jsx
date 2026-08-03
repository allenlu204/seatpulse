import { useState } from 'react'
import { Input, Select, Button, SectionHeader } from '../ui'

const PARTY_SIZE_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
  value: String(n),
  label: `${n} ${n === 1 ? 'guest' : 'guests'}`,
}))

// Status text is Chinese per the project's language rule. Previously this
// row only ever rendered in mock mode (live slots were always
// displayState='live_unknown', which suppresses the row) — API-SLOT-02 gives
// live mode a real displayState, so the row now renders live too and needs
// a translated label instead of the raw English state name.
const AVAILABILITY_LABEL = {
  available: '可預約',
  full_waitlist_available: '已滿・可候補',
  full_no_waitlist: '候補已滿',
  waitlist_full: '候補已滿',
}

export default function ReservationForm({ slot, formData, onChange, onSubmit, isSubmitting = false, isLive = false }) {
  const [errors, setErrors] = useState({})

  const waitlistDisabled =
    slot.displayState === 'full_no_waitlist' || slot.displayState === 'waitlist_full'

  const waitlistHelperText = waitlistDisabled
    ? slot.displayState === 'waitlist_full'
      ? 'Waitlist is full — no more entries accepted.'
      : 'Waitlist is not available for this slot.'
    : "If checked and the slot is full, you'll be added to the waitlist."

  function handleSubmit(e) {
    e.preventDefault()
    const next = {}
    if (!formData.name.trim()) next.name = 'Name is required.'
    if (Object.keys(next).length) {
      setErrors(next)
      return
    }
    setErrors({})
    onSubmit()
  }

  return (
    <div style={{ maxWidth: 'var(--form-max-width)', marginInline: 'auto' }}>
      <SectionHeader
        eyebrow="Step 3 of 3"
        title="Fill in your details"
        description="Enter your details to complete the reservation."
        style={{ marginBottom: 'var(--space-8)' }}
      />

      {/* Slot summary strip */}
      <div
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--card-radius)',
          padding: 'var(--space-4) var(--space-6)',
          marginBottom: 'var(--space-8)',
          display: 'flex',
          gap: 'var(--space-8)',
          flexWrap: 'wrap',
        }}
      >
        {[
          { label: 'Slot', value: slot.timeLabel },
          { label: 'Service', value: slot.serviceLabel },
          slot.confirmedCount != null
            ? { label: 'Confirmed', value: `${slot.confirmedCount} / ${slot.capacity}` }
            : { label: 'Capacity', value: `${slot.capacity} seats` },
          slot.displayState !== 'live_unknown'
            ? { label: 'Availability', value: AVAILABILITY_LABEL[slot.displayState] ?? slot.displayState.replace(/_/g, ' ') }
            : null,
        ].filter(Boolean).map(({ label, value }) => (
          <div key={label}>
            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--color-text-secondary)',
                margin: '0 0 2px',
              }}
            >
              {label}
            </p>
            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-sm)',
                fontWeight: 500,
                color: 'var(--color-text-primary)',
                margin: 0,
              }}
            >
              {value}
            </p>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <Input
            id="customer-name"
            name="name"
            label="Your name"
            placeholder="e.g. Alex Kim"
            value={formData.name}
            onChange={(e) => onChange('name', e.target.value)}
            error={errors.name}
          />

          <Select
            id="party-size"
            name="partySize"
            label="Party size"
            value={formData.partySize}
            onChange={(e) => onChange('partySize', e.target.value)}
            options={PARTY_SIZE_OPTIONS}
            helperText="Party size is recorded with your reservation."
          />

          {/* Allow waitlist — native checkbox styled with design tokens */}
          <div>
            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 'var(--space-3)',
                cursor: waitlistDisabled ? 'not-allowed' : 'pointer',
                opacity: waitlistDisabled ? 0.5 : 1,
                userSelect: 'none',
              }}
            >
              <input
                type="checkbox"
                checked={waitlistDisabled ? false : formData.allowWaitlist}
                onChange={(e) =>
                  !waitlistDisabled && onChange('allowWaitlist', e.target.checked)
                }
                disabled={waitlistDisabled}
                style={{
                  marginTop: '2px',
                  width: '16px',
                  height: '16px',
                  flexShrink: 0,
                  accentColor: 'var(--color-primary)',
                  cursor: waitlistDisabled ? 'not-allowed' : 'pointer',
                }}
              />
              <div>
                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-sm)',
                    fontWeight: 500,
                    color: 'var(--color-text-primary)',
                    margin: '0 0 2px',
                  }}
                >
                  Join waitlist if slot is full
                </p>
                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-xs)',
                    color: 'var(--color-text-secondary)',
                    margin: 0,
                    lineHeight: 1.5,
                  }}
                >
                  {waitlistHelperText}
                </p>
              </div>
            </label>
          </div>

          {/* ONE primary CTA for the page */}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={isSubmitting}
            style={{ width: '100%', opacity: isSubmitting ? 0.65 : 1 }}
          >
            {isSubmitting ? 'Submitting…' : 'Request reservation'}
          </Button>

          {!isLive && (
            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-xs)',
                color: 'var(--color-text-secondary)',
                margin: 0,
                textAlign: 'center',
                lineHeight: 1.5,
              }}
            >
              This is a sample reservation — no booking is made.
            </p>
          )}
        </div>
      </form>
    </div>
  )
}
