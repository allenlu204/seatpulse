import { useState } from 'react'
import { Input, Select, Button, SectionHeader } from '../ui'

const PARTY_SIZE_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
  value: String(n),
  label: `${n} ${n === 1 ? 'guest' : 'guests'}`,
}))

export default function ReservationForm({ slot, formData, onChange, onSubmit, isSubmitting = false, isLive = false }) {
  const [errors, setErrors] = useState({})

  const waitlistDisabled =
    slot.displayState === 'full_no_waitlist' || slot.displayState === 'waitlist_full'

  const waitlistHelperText = waitlistDisabled
    ? slot.displayState === 'waitlist_full'
      ? 'Waitlist is full — no more entries accepted.'
      : 'Waitlist is not available for this slot.'
    : 'If checked and the slot is full, your request joins the FIFO waitlist.'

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
        description={
          isLive
            ? 'Live mode — submits to POST /reservations. Your name is collected locally; the backend stores a generated customer UUID only.'
            : 'Mock-only form — no data is sent anywhere. Submitting simulates the backend outcome based on the selected slot state.'
        }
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
          { label: 'Confirmed', value: `${slot.confirmedCount} / ${slot.capacity}` },
          { label: 'Slot state', value: slot.displayState.replace(/_/g, ' ') },
        ].map(({ label, value }) => (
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
            helperText="Demo only — party size does not affect slot capacity semantics."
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
            {isSubmitting
              ? 'Submitting…'
              : isLive
                ? 'Reserve now'
                : 'Simulate reservation'}
          </Button>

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
            {isLive
              ? 'Calls POST /reservations · customer UUID generated client-side · name not sent to backend.'
              : 'No API call is made. Result is determined by the selected slot’s display state.'}
          </p>
        </div>
      </form>
    </div>
  )
}
