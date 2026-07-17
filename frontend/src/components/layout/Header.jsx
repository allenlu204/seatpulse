import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

const CORE_NAV = [
  { to: '/',             label: 'Home',         end: true },
  { to: '/reservation',  label: 'Reservation',  end: false },
  { to: '/waitlist',     label: 'Waitlist',     end: false },
  { to: '/confirmation', label: 'Confirmation', end: false },
  { to: '/about',        label: 'About',        end: false },
  { to: '/future',       label: 'Future',       end: false },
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

const authLinkStyle = {
  fontFamily: 'var(--font-ui)',
  fontSize: 'var(--text-sm)',
  fontWeight: 500,
  color: 'var(--color-text-inverse)',
  whiteSpace: 'nowrap',
  textDecoration: 'none',
}

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { isAuthenticated, isInitializing, initError, user, logout } = useAuth()
  const navigate = useNavigate()

  // Auth-link state: stable only when initialization is done and error is not retryable
  const authReady = !isInitializing && initError !== 'retryable'

  function handleLogout() {
    logout()
    navigate('/')
  }

  function renderAuthLinks(mobile = false) {
    if (!authReady) return null

    if (isAuthenticated) {
      return (
        <>
          <NavLink
            to="/account/reservations"
            style={navLinkStyle}
            onClick={mobile ? () => setMenuOpen(false) : undefined}
          >
            My Reservations
          </NavLink>
          <span
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-xs)',
              color: 'var(--color-text-inverse)',
              opacity: 0.7,
              whiteSpace: 'nowrap',
              maxWidth: '160px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
            title={user?.email}
          >
            {user?.email}
          </span>
          <button
            onClick={() => { if (mobile) setMenuOpen(false); handleLogout() }}
            style={{
              ...authLinkStyle,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            Sign out
          </button>
        </>
      )
    }

    return (
      <>
        <NavLink
          to="/register"
          style={navLinkStyle}
          onClick={mobile ? () => setMenuOpen(false) : undefined}
        >
          Register
        </NavLink>
        <NavLink
          to="/login"
          style={navLinkStyle}
          onClick={mobile ? () => setMenuOpen(false) : undefined}
        >
          Sign in
        </NavLink>
      </>
    )
  }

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

        {/* Desktop nav */}
        <nav
          className="sp-desktop-nav"
          style={{ gap: 'var(--space-6)', alignItems: 'center' }}
        >
          {CORE_NAV.map(({ to, label, end }) => (
            <NavLink key={to} to={to} end={end} style={navLinkStyle}>
              {label}
            </NavLink>
          ))}
          {renderAuthLinks(false)}
        </nav>

        {/* Mobile toggle */}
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

      {/* Mobile nav panel */}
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
          {CORE_NAV.map(({ to, label, end }) => (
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
          {renderAuthLinks(true)}
        </nav>
      )}
    </header>
  )
}
