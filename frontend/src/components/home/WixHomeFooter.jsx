import { Link } from 'react-router-dom'

const FOOTER_NAV = [
  { label: 'HOME',         to: '/' },
  { label: 'RESERVATION',  to: '/reservation' },
  { label: 'WAITLIST',     to: '/waitlist' },
  { label: 'CONFIRMATION', to: '/confirmation' },
  { label: 'ABOUT',        to: '/about' },
  { label: 'FUTURE',       to: '/future' },
]

export default function WixHomeFooter() {
  return (
    <footer className="wix-home-footer">
      <div className="wix-home-footer__brand">
        <img
          src="/wix-home/seatpause-emblem.svg"
          alt="SeatPulse"
          className="wix-home-footer__emblem"
        />
        <p className="wix-home-footer__wordmark">SeatPulse</p>
        <p className="wix-home-footer__subtitle">CUISINE &amp; RESTAURANT RESERVATION</p>
      </div>

      <nav className="wix-home-footer__nav" aria-label="Footer navigation">
        {FOOTER_NAV.map(({ label, to }) => (
          <Link key={label} to={to} className="wix-home-footer__nav-link">
            {label}
          </Link>
        ))}
      </nav>

      <hr className="wix-home-footer__divider" />

      <div className="wix-home-footer__contact">
        <p>110 1F., No. 10, Alley 59, Lane 284, Wuxing St., Xinyi Dist., Taipei</p>
        <p><a href="tel:0975260964">097-526-0964</a></p>
        <p><a href="mailto:allenlu204@gmail.com">allenlu204@gmail.com</a></p>
      </div>

      {/* Social icons — Instagram, Facebook, Tripadvisor.
          No real account URLs exist; rendered as non-navigation disabled elements. */}
      <div className="wix-home-footer__social" role="list" aria-label="Social media (not linked)">
        <span
          className="wix-home-footer__social-item"
          role="listitem"
          aria-label="Instagram (not linked)"
          title="Instagram"
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2" y="2" width="20" height="20" rx="6" ry="6"
                  stroke="#FFF6EB" strokeWidth="1.5"/>
            <circle cx="12" cy="12" r="5" stroke="#FFF6EB" strokeWidth="1.5"/>
            <circle cx="17.5" cy="6.5" r="1.2" fill="#FFF6EB"/>
          </svg>
        </span>
        <span
          className="wix-home-footer__social-item"
          role="listitem"
          aria-label="Facebook (not linked)"
          title="Facebook"
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"
                  stroke="#FFF6EB" strokeWidth="1.5" strokeLinejoin="round"/>
          </svg>
        </span>
        <span
          className="wix-home-footer__social-item"
          role="listitem"
          aria-label="Tripadvisor (not linked)"
          title="Tripadvisor"
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 3C7 3 3 7 3 12s4 9 9 9 9-4 9-9-4-9-9-9z"
                  stroke="#FFF6EB" strokeWidth="1.5"/>
            <circle cx="8.5" cy="13" r="2" stroke="#FFF6EB" strokeWidth="1.2"/>
            <circle cx="15.5" cy="13" r="2" stroke="#FFF6EB" strokeWidth="1.2"/>
            <path d="M5 10c1.5-1.5 3.5-2.5 7-2.5s5.5 1 7 2.5"
                  stroke="#FFF6EB" strokeWidth="1.2" strokeLinecap="round"/>
          </svg>
        </span>
      </div>

      <hr className="wix-home-footer__divider" />

      <p className="wix-home-footer__copyright">
        &copy; 2025 by SeatPulse. All rights reserved.
      </p>
    </footer>
  )
}
