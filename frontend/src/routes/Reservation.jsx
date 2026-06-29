import { useState } from 'react'
import { mockRestaurants }    from '../data/mockRestaurants'
import { mockSlots }          from '../data/mockSlots'
import { API_MODE }           from '../api/client'
import { createReservation }  from '../api/reservations'
import ReservationHero        from '../components/reservation/ReservationHero'
import RestaurantSelector     from '../components/reservation/RestaurantSelector'
import SlotSelector           from '../components/reservation/SlotSelector'
import ReservationForm        from '../components/reservation/ReservationForm'
import ReservationResultPanel from '../components/reservation/ReservationResultPanel'

const isLive = API_MODE === 'live'

export default function Reservation() {
  const [selectedRestaurantId, setSelectedRestaurantId] = useState(null)
  const [selectedSlotId, setSelectedSlotId]             = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    partySize: '2',
    allowWaitlist: false,
  })
  const [result, setResult]             = useState(null)  // outcome string
  const [liveData, setLiveData]         = useState(null)  // { reservation, isReplay, errorDetail }
  const [isSubmitting, setIsSubmitting] = useState(false)

  const selectedRestaurant = mockRestaurants.find((r) => r.id === selectedRestaurantId) ?? null
  const selectedSlot       = mockSlots.find((s) => s.id === selectedSlotId) ?? null
  const restaurantSlots    = mockSlots.filter((s) => s.restaurantId === selectedRestaurantId)

  function handleSelectRestaurant(id) {
    setSelectedRestaurantId(id)
    setSelectedSlotId(null)
    setResult(null)
    setLiveData(null)
  }

  function handleSelectSlot(id) {
    setSelectedSlotId(id)
    setResult(null)
    setLiveData(null)
  }

  function handleFormChange(field, value) {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit() {
    if (!selectedSlot || isSubmitting) return
    setIsSubmitting(true)
    try {
      const res = await createReservation({
        slot:          selectedSlot,
        slotId:        selectedSlot.id,
        allowWaitlist: formData.allowWaitlist,
      })
      setResult(res.outcome)
      setLiveData(res)
    } catch (unexpectedError) {
      setResult('error')
      setLiveData({
        outcome: 'error',
        reservation: null,
        isReplay: false,
        errorDetail: unexpectedError.message,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleReset() {
    setResult(null)
    setLiveData(null)
  }

  const sectionLight = { background: 'var(--color-bg)',       paddingTop: 'var(--space-16)', paddingBottom: 'var(--space-16)' }
  const sectionMuted = { background: 'var(--color-bg-muted)', paddingTop: 'var(--space-16)', paddingBottom: 'var(--space-16)' }

  return (
    <>
      <ReservationHero />

      {/* ── Step 1: Restaurant selector ── */}
      <section style={sectionMuted}>
        <div className="sp-container">
          <RestaurantSelector
            restaurants={mockRestaurants}
            selectedId={selectedRestaurantId}
            onSelect={handleSelectRestaurant}
          />
        </div>
      </section>

      {/* ── Step 2: Slot selector (mounts when restaurant is chosen) ── */}
      {selectedRestaurantId && (
        <section style={sectionLight}>
          <div className="sp-container">
            <SlotSelector
              slots={restaurantSlots}
              selectedSlotId={selectedSlotId}
              onSelect={handleSelectSlot}
            />
          </div>
        </section>
      )}

      {/* ── Step 3: Form (mounts when slot is chosen; unmounts when result is shown) ── */}
      {selectedSlotId && !result && (
        <section style={sectionMuted}>
          <div className="sp-container">
            <ReservationForm
              slot={selectedSlot}
              formData={formData}
              onChange={handleFormChange}
              onSubmit={handleSubmit}
              isSubmitting={isSubmitting}
              isLive={isLive}
            />
          </div>
        </section>
      )}

      {/* ── Result panel (replaces form after submit) ── */}
      {result && (
        <section style={sectionLight}>
          <div className="sp-container">
            <ReservationResultPanel
              result={result}
              slot={selectedSlot}
              restaurant={selectedRestaurant}
              formData={formData}
              liveData={liveData}
              isLive={isLive}
              onReset={handleReset}
            />
          </div>
        </section>
      )}
    </>
  )
}
