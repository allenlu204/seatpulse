import { Link } from 'react-router-dom'
import { SectionHeader } from '../ui'

const _actionButtonStyle = {
  fontFamily:     'var(--font-ui)',
  fontSize:       'var(--text-base)',
  fontWeight:     600,
  borderRadius:   'var(--radius-md)',
  padding:        '0 var(--space-6)',
  height:         'var(--button-height)',
  display:        'inline-flex',
  alignItems:     'center',
  justifyContent: 'center',
  textDecoration: 'none',
  whiteSpace:     'nowrap',
}

/**
 * FE-WAIT-02: guest-facing replacement for the live-mode active-waitlist area.
 * Stays on /waitlist (no auto-redirect), shows no reservation data — real or
 * fake — and explains that login is required to view active Waitlist entries.
 */
export default function GuestWaitlistLoginPrompt() {
  return (
    <section
      className="wl-functional-area"
      style={{
        // Round 3A: same cream tone as WaitlistHero (which now sits directly
        // below this section) so the page background reads as one continuous
        // block, not a seam between two different tones.
        background: 'var(--waitlist-cream)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="Your waitlist"
          title="Sign in to view your waitlist"
          style={{ marginBottom: 'var(--space-8)' }}
        />

        <div
          style={{
            maxWidth: '520px',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--card-radius)',
            padding: 'var(--card-padding)',
          }}
        >
          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-base)',
              color: 'var(--color-text-secondary)',
              lineHeight: 1.65,
              margin: '0 0 var(--space-6)',
            }}
          >
            查看目前的候位訂位需要先登入會員帳號。登入後即可看到您本人的候位順序與候補成功通知。
          </p>

          <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
            <Link
              to="/login"
              className="wl-link-button"
              style={{ ..._actionButtonStyle, background: 'var(--color-primary)', color: 'var(--color-primary-fg)' }}
            >
              登入
            </Link>
            <Link
              to="/register"
              className="wl-link-button"
              style={{ ..._actionButtonStyle, background: 'transparent', color: 'var(--color-text-primary)', border: '1.5px solid var(--color-border)' }}
            >
              註冊
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
