import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import '../../styles/wix-home.css'

// Order matches the locked header spec:
// Guest:  HOME, RESERVATION, WAITLIST, CONFIRMATION, ABOUT, FUTURE, REGISTER, LOGIN
// Member: HOME, RESERVATION, WAITLIST, CONFIRMATION, MY RESERVATIONS, THANKS, ABOUT, FUTURE, LOGOUT
const PRIMARY_NAV_LINKS = [
  { label: 'HOME',         to: '/' },
  { label: 'RESERVATION',  to: '/reservation' },
  { label: 'WAITLIST',     to: '/waitlist' },
  { label: 'CONFIRMATION', to: '/confirmation' },
]

const MEMBER_ONLY_NAV_LINKS = [
  { label: 'MY RESERVATIONS', to: '/account/reservations' },
  { label: 'THANKS',          to: '/thanks' },
]

const TAIL_NAV_LINKS = [
  { label: 'ABOUT',  to: '/about' },
  { label: 'FUTURE', to: '/future' },
]

export default function WixHomeHeader() {
  const { user, logout } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  const navLinks = [
    ...PRIMARY_NAV_LINKS,
    ...(user ? MEMBER_ONLY_NAV_LINKS : []),
    ...TAIL_NAV_LINKS,
  ]

  function closeMobile() {
    setMobileOpen(false)
  }

  return (
    <>
      <header className="wix-home-header">
        <Link to="/" className="wix-home-header__brand" aria-label="SeatPulse home">
          <img
            src="/wix-home/seatpause-emblem.svg"
            alt=""
            className="wix-home-header__emblem"
            aria-hidden="true"
          />
          <span className="wix-home-header__wordmark">S&amp;P</span>
        </Link>

        <nav className="wix-home-header__nav" aria-label="Main navigation">
          {navLinks.map(({ label, to }) => (
            <NavLink
              key={label}
              to={to}
              end={to === '/'}
              className="wix-home-header__nav-link"
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="wix-home-header__auth">
          {user ? (
            <button
              type="button"
              className="wix-home-header__auth-btn"
              onClick={logout}
            >
              LOGOUT
            </button>
          ) : (
            <>
              <Link to="/register" className="wix-home-header__auth-link">
                REGISTER
              </Link>
              <Link to="/login" className="wix-home-header__auth-link">
                LOGIN
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="wix-home-header__hamburger"
          aria-label="Open navigation menu"
          onClick={() => setMobileOpen(true)}
        >
          <span />
          <span />
          <span />
        </button>
      </header>

      <div
        className={`wix-home-header__mobile-nav${mobileOpen ? '' : ' wix-home-header__mobile-nav--hidden'}`}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
      >
        <button
          type="button"
          className="wix-home-header__mobile-close"
          aria-label="Close navigation menu"
          onClick={closeMobile}
        >
          ✕
        </button>

        <div className="wix-home-header__mobile-auth">
          {user ? (
            <button
              type="button"
              className="wix-home-header__mobile-auth-btn"
              onClick={() => { logout(); closeMobile() }}
            >
              LOGOUT
            </button>
          ) : (
            <Link
              to="/login"
              className="wix-home-header__mobile-auth-link"
              onClick={closeMobile}
            >
              LOGIN
            </Link>
          )}
        </div>

        {navLinks.map(({ label, to }) => (
          <div key={label} className="wix-home-header__mobile-item">
            <Link
              to={to}
              className="wix-home-header__mobile-link"
              onClick={closeMobile}
            >
              {label}
            </Link>
          </div>
        ))}

        {!user && (
          <div className="wix-home-header__mobile-item">
            <Link
              to="/register"
              className="wix-home-header__mobile-link"
              onClick={closeMobile}
            >
              REGISTER
            </Link>
          </div>
        )}
      </div>
    </>
  )
}
