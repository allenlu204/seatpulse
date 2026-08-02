import { useState } from 'react'
import { useSearchParams, useLocation, Navigate } from 'react-router-dom'
import { API_MODE } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { mockRestaurants } from '../data/mockRestaurants'
import { mockSlots } from '../data/mockSlots'
import { SCENARIO_DETAIL } from '../data/mockConfirmation'
import ConfirmationHero from '../components/confirmation/ConfirmationHero'
import ReservationSummary from '../components/confirmation/ReservationSummary'
import CustomerInfoPanel from '../components/confirmation/CustomerInfoPanel'
import FinalConfirmPanel from '../components/confirmation/FinalConfirmPanel'
import ConfirmationResult from '../components/confirmation/ConfirmationResult'
import PendingConfirmationView from '../components/confirmation/PendingConfirmationView'

const SECTION = {
  background:    'var(--color-bg)',
  paddingTop:    'var(--space-16)',
  paddingBottom: 'var(--space-16)',
}

function LoadingShell() {
  return (
    <>
      <ConfirmationHero />
      <section style={SECTION}>
        <div className="sp-container">
          <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', margin: 0 }}>
            Loading…
          </p>
        </div>
      </section>
    </>
  )
}

// Direct-entry empty state: no ?token= and no ?id= present. Stays on /confirmation
// (no auto-redirect) for both guest and member per the locked Confirmation spec.
function NoRoutingSignalEmptyState({ mode }) {
  return (
    <>
      <ConfirmationHero />
      <section style={SECTION}>
        <div className="sp-container">
          <div style={{ padding: 'var(--space-10) 0', maxWidth: '480px' }}>
            <p style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 var(--space-4)', lineHeight: 1.2 }}>
              目前沒有待確認訂位
            </p>
            <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', color: 'var(--color-text-secondary)', lineHeight: 1.65, margin: '0 0 var(--space-8)' }}>
              {mode === 'member'
                ? '您目前沒有待確認的訂位。您可以前往「我的訂位」查看所有訂位，或重新建立一筆新訂位。'
                : '目前沒有可確認的訂位資訊。您可以重新建立一筆新訂位。'}
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
              {mode === 'member' && (
                <a href="/account/reservations" style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-primary)', textDecoration: 'underline' }}>
                  前往我的訂位
                </a>
              )}
              <a href="/reservation" style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-primary)', textDecoration: 'underline' }}>
                建立新訂位
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export default function Confirmation() {
  // All hooks must come before any conditional returns (Rules of Hooks)
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const { isAuthenticated, isInitializing } = useAuth()
  const [scenario,  setScenario]  = useState('confirmed')
  const [formData,  setFormData]  = useState({ name: '', email: '', phone: '' })
  const [submitted, setSubmitted] = useState(false)
  const [errors,    setErrors]    = useState({})

  const token   = searchParams.get('token')
  const idParam = searchParams.get('id')
  const memberState = location.state  // { reservationId, reservation, serverNow } set by Reservation.jsx

  // ── Live mode routing ──────────────────────────────────────────────────────
  if (API_MODE === 'live') {

    // 1. Guest token path — highest priority; does not require auth
    if (token) {
      return (
        <>
          <ConfirmationHero />
          <section style={SECTION}>
            <div className="sp-container">
              <PendingConfirmationView mode="guest" token={token} />
            </div>
          </section>
        </>
      )
    }

    // 2. Member ID path — ?id=<reservation_id>
    if (idParam) {
      // Wait for auth to settle before deciding whether to show the view or redirect to login
      if (isInitializing) return <LoadingShell />
      if (!isAuthenticated) return <Navigate to="/login" replace />

      // Bootstrap with navigation state only when the IDs match (avoids stale data on page refresh)
      const stateMatchesId = (
        memberState?.reservationId !== undefined &&
        String(memberState.reservationId) === idParam
      )
      return (
        <>
          <ConfirmationHero />
          <section style={SECTION}>
            <div className="sp-container">
              <PendingConfirmationView
                mode="member"
                reservationId={idParam}
                initialReservation={stateMatchesId ? (memberState.reservation ?? null) : null}
                initialServerNow={stateMatchesId ? (memberState.serverNow ?? null) : null}
              />
            </div>
          </section>
        </>
      )
    }

    // 3. Live mode with no routing signal — stay on the page and show an
    // in-place empty state (no auto-redirect) for both guest and member.
    if (isInitializing) return <LoadingShell />
    return <NoRoutingSignalEmptyState mode={isAuthenticated ? 'member' : 'guest'} />
  }

  // ── Mock / demo experience ────────────────────────────────────────────────
  const detail     = SCENARIO_DETAIL[scenario]
  const restaurant = mockRestaurants.find((r) => r.id === detail.restaurantId)
  const slot       = mockSlots.find((s) => s.id === detail.slotId)

  function handleFormChange(field, value) {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  function handleScenarioChange(value) {
    setScenario(value)
  }

  function handleSubmit() {
    const next = {}
    if (!formData.name.trim())  next.name  = 'Name is required.'
    if (!formData.email.trim()) next.email = 'Email is required.'
    if (Object.keys(next).length) {
      setErrors(next)
      return
    }
    setErrors({})
    setSubmitted(true)
  }

  function handleReset() {
    setSubmitted(false)
  }

  return (
    <>
      <ConfirmationHero />

      {!submitted ? (
        <>
          <ReservationSummary
            restaurant={restaurant}
            slot={slot}
            detail={detail}
            scenario={scenario}
            onScenarioChange={handleScenarioChange}
          />

          <CustomerInfoPanel
            formData={formData}
            onChange={handleFormChange}
            errors={errors}
          />

          <FinalConfirmPanel
            detail={detail}
            onSubmit={handleSubmit}
          />
        </>
      ) : (
        <ConfirmationResult
          detail={detail}
          restaurant={restaurant}
          slot={slot}
          formData={formData}
          onReset={handleReset}
        />
      )}
    </>
  )
}
