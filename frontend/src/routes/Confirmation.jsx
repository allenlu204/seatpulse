import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { API_MODE } from '../api/client'
import { mockRestaurants } from '../data/mockRestaurants'
import { mockSlots } from '../data/mockSlots'
import { SCENARIO_DETAIL } from '../data/mockConfirmation'
import ConfirmationHero from '../components/confirmation/ConfirmationHero'
import ReservationSummary from '../components/confirmation/ReservationSummary'
import CustomerInfoPanel from '../components/confirmation/CustomerInfoPanel'
import FinalConfirmPanel from '../components/confirmation/FinalConfirmPanel'
import ConfirmationResult from '../components/confirmation/ConfirmationResult'
import LiveReservationView from '../components/confirmation/LiveReservationView'

export default function Confirmation() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  // Live token path: render live reservation lookup instead of the sample experience
  if (API_MODE === 'live' && token) {
    return (
      <>
        <ConfirmationHero />
        <section style={{ background: 'var(--color-bg)', paddingTop: 'var(--space-16)', paddingBottom: 'var(--space-16)' }}>
          <div className="sp-container">
            <LiveReservationView token={token} />
          </div>
        </section>
      </>
    )
  }

  const [scenario,   setScenario]   = useState('confirmed')
  const [formData,   setFormData]   = useState({ name: '', email: '', phone: '' })
  const [submitted,  setSubmitted]  = useState(false)
  const [errors,     setErrors]     = useState({})

  // Derive restaurant + slot from the selected example
  const detail     = SCENARIO_DETAIL[scenario]
  const restaurant = mockRestaurants.find((r) => r.id === detail.restaurantId)
  const slot       = mockSlots.find((s) => s.id === detail.slotId)

  function handleFormChange(field, value) {
    setFormData((prev) => ({ ...prev, [field]: value }))
    // Clear error on change
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  function handleScenarioChange(value) {
    setScenario(value)
    // Don't reset formData so the user doesn't have to retype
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
    // Keep formData and scenario so the user can adjust and re-submit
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
