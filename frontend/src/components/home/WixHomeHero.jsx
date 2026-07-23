import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function WixHomeHero() {
  const { user, logout } = useAuth()

  return (
    <section className="wix-home-hero" aria-label="Hero">
      <div className="wix-home-hero__overlay" aria-hidden="true" />

      <div className="wix-home-hero__content">
        {/* Desktop/tablet: left ornament in flex row */}
        <img
          src="/wix-home/hero-ornament.svg"
          alt=""
          aria-hidden="true"
          className="wix-home-hero__ornament wix-home-hero__ornament--side"
        />

        {/* Mobile: ornament pair shown above text */}
        <div className="wix-home-hero__ornaments-mobile" aria-hidden="true">
          <img src="/wix-home/hero-ornament.svg"      alt="" className="wix-home-hero__ornament" />
          <img src="/wix-home/hero-ornament-thin.svg" alt="" className="wix-home-hero__ornament" />
        </div>

        <div className="wix-home-hero__text">
          <h1 className="wix-home-hero__heading">Welcome to SeatPulse</h1>
          <p className="wix-home-hero__subtitle">CUISINE &amp; RESTAURANT RESERVATION</p>

          <div className="wix-home-hero__buttons">
            {user ? (
              <>
                <Link to="/account/reservations" className="wix-home-hero__btn">
                  MY RESERVATIONS
                </Link>
                <button type="button" className="wix-home-hero__btn" onClick={logout}>
                  LOG OUT
                </button>
              </>
            ) : (
              <>
                <Link to="/login"    className="wix-home-hero__btn">SIGN IN</Link>
                <Link to="/register" className="wix-home-hero__btn">REGISTER</Link>
              </>
            )}
          </div>
        </div>

        {/* Desktop/tablet: right ornament in flex row */}
        <img
          src="/wix-home/hero-ornament-thin.svg"
          alt=""
          aria-hidden="true"
          className="wix-home-hero__ornament wix-home-hero__ornament--side"
        />
      </div>
    </section>
  )
}
