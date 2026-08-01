import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import '../../styles/wix-home.css'

const NAV_LINKS = [
  { label: 'HOME',        to: '/' },
  { label: 'RESERVATION', to: '/reservation' },
  { label: 'ABOUT',       to: '/about' },
  { label: 'FUTURE',      to: '/future' },
  { label: 'THANKS',      to: '/thanks' },
]

export default function WixHomeHeader() {
  const { user, logout } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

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
          {NAV_LINKS.map(({ label, to }) => (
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
            <>
              <Link to="/account/reservations" className="wix-home-header__auth-link">
                MY RESERVATIONS
              </Link>
              <button
                type="button"
                className="wix-home-header__auth-btn"
                onClick={logout}
              >
                LOG OUT
              </button>
            </>
          ) : (
            <>
              <Link to="/register" className="wix-home-header__auth-link">
                REGISTER
              </Link>
              <Link to="/login" className="wix-home-header__auth-link">
                LOG IN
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
              LOG OUT
            </button>
          ) : (
            <Link
              to="/login"
              className="wix-home-header__mobile-auth-link"
              onClick={closeMobile}
            >
              LOG IN
            </Link>
          )}
        </div>

        {NAV_LINKS.map(({ label, to }) => (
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

        {user ? (
          <div className="wix-home-header__mobile-item">
            <Link
              to="/account/reservations"
              className="wix-home-header__mobile-link"
              onClick={closeMobile}
            >
              MY RESERVATIONS
            </Link>
          </div>
        ) : (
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
