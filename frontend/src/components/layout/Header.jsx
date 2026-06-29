import { useState } from 'react'
import { NavLink } from 'react-router-dom'

const NAV_LINKS = [
  { to: '/',             label: 'Home',         end: true },
  { to: '/reservation',  label: 'Reservation',  end: false },
  { to: '/waitlist',     label: 'Waitlist',      end: false },
  { to: '/confirmation', label: 'Confirmation',  end: false },
  { to: '/about',        label: 'About',         end: false },
  { to: '/future',       label: 'Future',        end: false },
]

function navLinkStyle({ isActive }) {
  return {
    fontFamily: 'var(--font-ui)',
    fontSize: 'var(--text-sm)',
    fontWeight: isActive ? 600 : 500,
    color: isActive ? 'var(--color-primary)' : 'var(--color-text-inverse)',
    transition: 'color 0.15s ease',
    whiteSpace: 'nowrap',
  }
}

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header
      style={{ background: 'var(--color-secondary)', position: 'sticky', top: 0, zIndex: 50 }}
    >
      {/* ── main bar ── */}
      <div
        style={{
          height: 'var(--navbar-height)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 var(--page-padding-sm)',
          maxWidth: 'var(--max-width)',
          marginInline: 'auto',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        {/* Wordmark */}
        <NavLink
          to="/"
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'var(--text-lg)',
            fontWeight: 700,
            color: 'var(--color-text-inverse)',
            letterSpacing: '-0.01em',
            flexShrink: 0,
          }}
        >
          SeatPulse
        </NavLink>

        {/* Desktop nav — controlled by .sp-desktop-nav in index.css */}
        <nav
          className="sp-desktop-nav"
          style={{ gap: 'var(--space-6)', alignItems: 'center' }}
        >
          {NAV_LINKS.map(({ to, label, end }) => (
            <NavLink key={to} to={to} end={end} style={navLinkStyle}>
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Mobile toggle — controlled by .sp-mobile-nav-toggle in index.css */}
        <button
          className="sp-mobile-nav-toggle"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={menuOpen}
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-sm)',
            fontWeight: 600,
            color: 'var(--color-text-inverse)',
            background: 'none',
            border: '1px solid var(--reservation-hero-border)',
            borderRadius: 'var(--radius-md)',
            padding: '6px 12px',
            cursor: 'pointer',
          }}
        >
          {menuOpen ? 'Close' : 'Menu'}
        </button>
      </div>

      {/* Mobile nav panel — only rendered when open; .sp-mobile-nav controls display per breakpoint */}
      {menuOpen && (
        <nav
          className="sp-mobile-nav"
          style={{
            borderTop: '1px solid var(--reservation-hero-border)',
            padding: 'var(--space-4) var(--page-padding-sm)',
            flexDirection: 'column',
            gap: 'var(--space-4)',
            maxWidth: 'var(--max-width)',
            marginInline: 'auto',
            width: '100%',
            boxSizing: 'border-box',
          }}
        >
          {NAV_LINKS.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              style={navLinkStyle}
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  )
}
