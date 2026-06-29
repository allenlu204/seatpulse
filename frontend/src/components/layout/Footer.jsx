export default function Footer() {
  return (
    <footer style={{ background: 'var(--color-secondary)', marginTop: 'auto' }}>
      <div
        className="sp-container"
        style={{
          paddingTop: 'var(--space-8)',
          paddingBottom: 'var(--space-8)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: 'var(--space-6)',
        }}
      >
        {/* Left: identity */}
        <div>
          <p
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'var(--text-base)',
              fontWeight: 700,
              color: 'var(--color-text-inverse)',
              margin: 0,
            }}
          >
            SeatPulse
          </p>
          <p
            style={{
              fontSize: 'var(--text-xs)',
              color: 'var(--reservation-hero-text-secondary)',
              margin: '4px 0 0',
            }}
          >
            Restaurant reservation system · Correctness-first backend
          </p>
        </div>

        {/* Right: text-only placeholder links */}
        <div style={{ display: 'flex', gap: 'var(--space-6)', flexWrap: 'wrap', alignItems: 'center' }}>
          {[
            { label: 'GitHub',      href: '#' },
            { label: 'Evidence',    href: '/about' },
            { label: 'Demo Script', href: '#' },
          ].map(({ label, href }) => (
            <a
              key={label}
              href={href}
              style={{
                fontSize: 'var(--text-xs)',
                fontWeight: 500,
                color: 'var(--reservation-hero-text-secondary)',
                transition: 'color 0.15s ease',
              }}
            >
              {label}
            </a>
          ))}
        </div>
      </div>
    </footer>
  )
}
