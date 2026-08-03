import { useState, useEffect } from 'react'
import { useSearchParams, useLocation, Link } from 'react-router-dom'
import { API_MODE } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { lookupReservationByToken } from '../api/reservations'
import { listMemberReservations } from '../api/memberReservations'
import { listRestaurants } from '../api/restaurants'
import SectionHeader from '../components/ui/SectionHeader'
import StatusBadge from '../components/ui/StatusBadge'
import '../styles/thanks.css'

function _fmtTaipei(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-US', {
    timeZone: 'Asia/Taipei',
    weekday:  'short',
    month:    'short',
    day:      'numeric',
    hour:     '2-digit',
    minute:   '2-digit',
    hour12:   false,
  })
}

// Deterministic latest-confirmed selection: confirmed_at DESC → created_at DESC → id DESC
function _latestConfirmed(items) {
  if (!Array.isArray(items) || items.length === 0) return null
  const confirmed = items.filter((r) => r.status === 'confirmed')
  if (confirmed.length === 0) return null
  return confirmed.sort((a, b) => {
    const ca = a.confirmed_at ? Date.parse(a.confirmed_at) : -Infinity
    const cb = b.confirmed_at ? Date.parse(b.confirmed_at) : -Infinity
    if (ca !== cb) return cb - ca
    const cra = Date.parse(a.created_at), crb = Date.parse(b.created_at)
    if (cra !== crb) return crb - cra
    return String(a.id) < String(b.id) ? 1 : -1
  })[0]
}

const WRAPPER_S = {
  background:    'var(--color-bg-muted)',
  minHeight:     '70vh',
  paddingTop:    'var(--space-16)',
  paddingBottom: 'var(--space-16)',
}

const INNER_S = {
  width:        '100%',
  maxWidth:     'var(--form-max-width)',
  marginInline: 'auto',
  padding:      '0 var(--page-padding-sm)',
}

const BACK_LINK_S = {
  display:        'inline-block',
  marginTop:      'var(--space-8)',
  fontFamily:     'var(--font-ui)',
  fontSize:       'var(--text-sm)',
  fontWeight:     600,
  color:          'var(--color-primary)',
  textDecoration: 'underline',
}

function ReservationDetail({ reservation, restaurantLabel }) {
  return (
    <div style={{
      background:    'var(--color-surface)',
      border:        '1px solid var(--color-border)',
      borderRadius:  'var(--card-radius)',
      padding:       'var(--space-6)',
      display:       'flex',
      flexDirection: 'column',
      gap:           'var(--space-4)',
      marginBottom:  'var(--space-4)',
    }}>
      <StatusBadge status={reservation.status} />

      {restaurantLabel && (
        <p className="th-restaurant-name" style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--color-text-primary)', margin: 0 }}>
          {restaurantLabel}
        </p>
      )}

      <p className="th-dynamic-text" style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', margin: 0 }}>
        {_fmtTaipei(reservation.starts_at)} – {_fmtTaipei(reservation.ends_at)}
      </p>
    </div>
  )
}

function LoadingThanks() {
  return (
    <div style={WRAPPER_S}>
      <div style={INNER_S}>
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
          載入中…
        </p>
      </div>
    </div>
  )
}

// Guest / unauthenticated — no reservation to display
function EmptyThanks() {
  return (
    <div style={WRAPPER_S}>
      <div style={{ ...INNER_S, textAlign: 'center' }}>
        <SectionHeader
          eyebrow="My Reservations"
          title="目前沒有可顯示的訂位"
          align="center"
          style={{ marginBottom: 'var(--space-8)' }}
        />
        <Link to="/" className="th-back-link" style={BACK_LINK_S}>返回首頁</Link>
      </div>
    </div>
  )
}

// Member — authenticated but no confirmed reservation found
function MemberEmptyThanks() {
  return (
    <div style={WRAPPER_S}>
      <div style={{ ...INNER_S, textAlign: 'center' }}>
        <SectionHeader
          eyebrow="My Account"
          title="No confirmed reservations yet"
          description="訂位確認完成後，將會顯示在這裡。"
          align="center"
          style={{ marginBottom: 'var(--space-8)' }}
        />
        <Link to="/account/reservations" className="th-back-link" style={BACK_LINK_S}>查看我的訂位</Link>
      </div>
    </div>
  )
}

export default function Thanks() {
  // All hooks at the top — required before any conditional returns
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const { isAuthenticated, isInitializing, token: authToken, handleUnauthorized } = useAuth()

  const token       = searchParams.get('token')
  const memberState = location.state  // { fromMember, reservation, restaurantLabel } — set by MemberReservations; null on refresh

  // Guest token fetch state
  const [guestLoadState,   setGuestLoadState]   = useState(null)
  const [guestReservation, setGuestReservation] = useState(null)

  // Member fetch state — bootstrap from navigation state for immediate render; replaced by API fetch
  const [memberLoadState,   setMemberLoadState]   = useState(null)
  const [memberReservation, setMemberReservation] = useState(
    (memberState?.fromMember && memberState?.reservation) ? memberState.reservation : null
  )

  // Restaurant name for the guest path — same public GET /restaurants + match
  // by restaurant_id pattern used elsewhere. Member path already receives
  // restaurantLabel via navigation state / MemberReservations.
  const [restaurants, setRestaurants] = useState([])
  useEffect(() => {
    if (API_MODE !== 'live' || !token) return
    let active = true
    listRestaurants().then((list) => {
      if (active && Array.isArray(list)) setRestaurants(list)
    }).catch(() => {})
    return () => { active = false }
  }, [token])
  function getRestaurantLabel(restaurantId) {
    if (!restaurantId) return null
    return restaurants.find((r) => r.id === String(restaurantId))?.name ?? null
  }

  // Guest token lookup
  useEffect(() => {
    if (API_MODE !== 'live' || !token) return
    let cancelled = false
    setGuestLoadState('loading')
    lookupReservationByToken(token)
      .then((res) => {
        if (cancelled) return
        if (res.found && res.reservation) {
          setGuestReservation(res.reservation)
          setGuestLoadState('found')
        } else {
          setGuestLoadState('not_found')
        }
      })
      .catch(() => { if (!cancelled) setGuestLoadState('error') })
    return () => { cancelled = true }
  }, [token])

  // Member confirmed-reservation fetch — refresh recovery path
  // Runs once auth has settled, no guest token is present, and member is authenticated
  useEffect(() => {
    if (API_MODE !== 'live' || token || isInitializing || !isAuthenticated || !authToken) return
    let cancelled = false
    setMemberLoadState('loading')
    listMemberReservations(authToken, { status: 'confirmed' })
      .then((res) => {
        if (cancelled) return
        if (res.status === 401) {
          handleUnauthorized()
          setMemberLoadState('unauthorized')
          return
        }
        if (res.ok && Array.isArray(res.items)) {
          const latest = _latestConfirmed(res.items)
          setMemberReservation(latest ?? null)
          setMemberLoadState(latest ? 'found' : 'empty')
        } else {
          setMemberLoadState('error')
        }
      })
      .catch(() => { if (!cancelled) setMemberLoadState('error') })
    return () => { cancelled = true }
  }, [token, isInitializing, isAuthenticated, authToken, handleUnauthorized])

  // ── Live mode routing ──────────────────────────────────────────────────────
  if (API_MODE === 'live') {

    // 1. Guest token path — fetch via public lookup, behavior unchanged
    if (token) {
      if (guestLoadState === 'loading' || guestLoadState === null) return <LoadingThanks />
      if (guestLoadState === 'found' && guestReservation) {
        return (
          <div style={WRAPPER_S}>
            <div style={INNER_S}>
              <SectionHeader
                eyebrow="Thank You"
                title="Thank you for your reservation"
                description="感謝您的預約，期待您的光臨。"
                style={{ marginBottom: 'var(--space-8)' }}
              />
              <ReservationDetail
                reservation={guestReservation}
                restaurantLabel={getRestaurantLabel(guestReservation.restaurant_id)}
              />
              <Link to="/" className="th-back-link" style={BACK_LINK_S}>返回首頁</Link>
            </div>
          </div>
        )
      }
      return <EmptyThanks />
    }

    // 2. Member path — wait for auth to settle before deciding
    if (isInitializing) return <LoadingThanks />

    if (isAuthenticated) {
      // Show loading only when no bootstrap data is available yet
      const fetchInFlight = memberLoadState === null || memberLoadState === 'loading'
      if (fetchInFlight && !memberReservation) return <LoadingThanks />

      if (memberReservation) {
        return (
          <div style={WRAPPER_S}>
            <div style={INNER_S}>
              <SectionHeader
                eyebrow="Thank You"
                title="Thank you for your reservation"
                description="感謝您的預約，期待您的光臨。"
                style={{ marginBottom: 'var(--space-8)' }}
              />
              <ReservationDetail
                reservation={memberReservation}
                restaurantLabel={memberState?.restaurantLabel ?? null}
              />
              <Link to="/account/reservations" className="th-back-link" style={BACK_LINK_S}>查看我的訂位</Link>
            </div>
          </div>
        )
      }

      // Fetch complete, no confirmed reservation
      return <MemberEmptyThanks />
    }

    // 3. Guest without token — direct navigation or header link
    return <EmptyThanks />
  }

  // ── Mock / demo experience ────────────────────────────────────────────────
  return (
    <div style={WRAPPER_S}>
      <div style={{ ...INNER_S, textAlign: 'center' }}>
        <SectionHeader
          eyebrow="Thank You"
          title="Thank you for your reservation"
          description="感謝您的預約，期待您的光臨。"
          align="center"
          style={{ marginBottom: 'var(--space-8)' }}
        />
        <Link to="/" className="th-back-link" style={BACK_LINK_S}>
          返回首頁
        </Link>
      </div>
    </div>
  )
}
