import { Button } from '../ui'

export default function FinalConfirmPanel({ detail, onSubmit }) {
  return (
    <section
      style={{
        background: 'var(--color-bg)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
        borderTop: '1px solid var(--color-border)',
      }}
    >
      <div className="sp-container">
        <div style={{ maxWidth: 'var(--form-max-width)', display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>

          {/* Scenario preview — what will be simulated */}
          <div
            style={{
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderLeft: '3px solid var(--confirmation-sage)',
              borderRadius: 'var(--radius-md)',
              padding: 'var(--space-4)',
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
                margin: '0 0 var(--space-2)',
              }}
            >
              Selected scenario
            </p>
            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-sm)',
                color: 'var(--color-text-primary)',
                margin: '0 0 var(--space-1)',
                fontWeight: 500,
              }}
            >
              {detail.eyebrow}
            </p>
            <p
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 'var(--text-xs)',
                color: 'var(--color-text-secondary)',
                margin: 0,
              }}
            >
              Expected result:{' '}
              <span style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>
                {detail.httpResult}
              </span>
            </p>
          </div>

          {/* ONE primary CTA for the entire page */}
          <Button
            type="button"
            variant="primary"
            size="lg"
            style={{ width: '100%' }}
            onClick={onSubmit}
          >
            Confirm reservation
          </Button>

          {/* Back navigation — ghost-styled anchor (not a primary Button) */}
          <a
            href="/reservation"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: 'var(--button-height)',
              padding: '0 var(--space-6)',
              fontSize: 'var(--text-base)',
              fontFamily: 'var(--font-ui)',
              fontWeight: 600,
              color: 'var(--color-text-primary)',
              background: 'transparent',
              border: '1.5px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              textDecoration: 'none',
              cursor: 'pointer',
              width: '100%',
              boxSizing: 'border-box',
            }}
          >
            Back to reservation
          </a>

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
            Mock only — no reservation will be created in a real database. No API call is made.
          </p>
        </div>
      </div>
    </section>
  )
}
