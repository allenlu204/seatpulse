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

    // 3. Live mode with no routing signal — redirect to a useful destination
    if (isInitializing) return <LoadingShell />
    return isAuthenticated
      ? <Navigate to="/account/reservations" replace />
      : <Navigate to="/reservation" replace />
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
