import { useState } from 'react'
import { Input, Select, Button, SectionHeader } from '../ui'

const PARTY_SIZE_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
  value: String(n),
  label: `${n} ${n === 1 ? 'guest' : 'guests'}`,
}))

export default function WaitlistForm({ formData, onChange, onSubmit }) {
  const [errors, setErrors] = useState({})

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
    <section
      style={{
        background: 'var(--waitlist-cream)',
        borderTop: '1px solid var(--color-border)',
        borderBottom: '1px solid var(--color-border)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <div style={{ maxWidth: 'var(--form-max-width)', marginInline: 'auto' }}>
          <SectionHeader
            eyebrow="Mock form"
            title="Add yourself to the queue"
            description="This form is mock-only. No data is sent anywhere. Submitting adds you to the end of the FIFO waitlist visualization below."
            style={{ marginBottom: 'var(--space-8)' }}
          />

          {/* FIFO rule callout */}
          <div
            style={{
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderLeft: '3px solid var(--waitlist-sunlight-gold)',
              borderRadius: 'var(--radius-md)',
              padding: 'var(--space-4)',
              marginBottom: 'var(--space-8)',
            }}
          >
            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-sm)',
                color: 'var(--color-text-secondary)',
                margin: 0,
                lineHeight: 1.6,
              }}
            >
              <strong style={{ color: 'var(--color-text-primary)' }}>Queue order is FIFO.</strong>{' '}
              Your position is determined by when your request arrives at the backend.
              The oldest waitlisted entry is always promoted first when a confirmed seat is released.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
              <Input
                id="waitlist-name"
                name="name"
                label="Your name"
                placeholder="e.g. Alex Kim"
                value={formData.name}
                onChange={(e) => onChange('name', e.target.value)}
                error={errors.name}
              />

              <Select
                id="waitlist-party-size"
                name="partySize"
                label="Party size"
                value={formData.partySize}
                onChange={(e) => onChange('partySize', e.target.value)}
                options={PARTY_SIZE_OPTIONS}
                helperText="Demo only — party size does not affect slot capacity semantics."
              />

              {/* ONE primary CTA for the entire page */}
              <Button type="submit" variant="primary" size="lg" style={{ width: '100%' }}>
                Join waitlist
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
                Mock only — no API call is made. Your entry will appear at the end of the
                queue visualization below.
              </p>
            </div>
          </form>
        </div>
      </div>
    </section>
  )
}
