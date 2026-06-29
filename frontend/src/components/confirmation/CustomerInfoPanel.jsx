import { Input, SectionHeader } from '../ui'

export default function CustomerInfoPanel({ formData, onChange, errors }) {
  return (
    <section
      style={{
        background: 'var(--confirmation-bg)',
        borderTop: '1px solid var(--color-border)',
        borderBottom: '1px solid var(--color-border)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <div style={{ maxWidth: 'var(--form-max-width)' }}>
          <SectionHeader
            eyebrow="Step 2 of 2"
            title="Customer information"
            description="Enter mock guest details. No real data is stored or transmitted — this form is for demo purposes only."
            style={{ marginBottom: 'var(--space-8)' }}
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
            <Input
              id="conf-name"
              name="name"
              label="Full name"
              placeholder="e.g. Alex Kim"
              value={formData.name}
              onChange={(e) => onChange('name', e.target.value)}
              error={errors.name}
            />

            <Input
              id="conf-email"
              name="email"
              type="email"
              label="Email address"
              placeholder="e.g. alex@example.com"
              value={formData.email}
              onChange={(e) => onChange('email', e.target.value)}
              error={errors.email}
              helperText={!errors.email ? 'Mock only — no email will be sent.' : undefined}
            />

            <Input
              id="conf-phone"
              name="phone"
              type="tel"
              label="Phone number (optional)"
              placeholder="e.g. +1 555 012 3456"
              value={formData.phone}
              onChange={(e) => onChange('phone', e.target.value)}
              helperText="Mock only — no SMS or notification will be sent."
            />
          </div>
        </div>
      </div>
    </section>
  )
}
