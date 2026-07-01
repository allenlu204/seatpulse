import { useState, useEffect } from 'react'
import { API_MODE }              from '../api/client'
import { listRestaurants, listSlotsByRestaurant } from '../api/restaurants'
import { createReservation }     from '../api/reservations'
import ReservationHero           from '../components/reservation/ReservationHero'
import RestaurantSelector        from '../components/reservation/RestaurantSelector'
import SlotSelector              from '../components/reservation/SlotSelector'
import ReservationForm           from '../components/reservation/ReservationForm'
import ReservationResultPanel    from '../components/reservation/ReservationResultPanel'

const isLive = API_MODE === 'live'

export default function Reservation() {
  const [restaurants, setRestaurants]           = useState([])
  const [restaurantsLoading, setRestaurantsLoading] = useState(true)
  const [slots, setSlots]                       = useState([])
  const [slotsLoading, setSlotsLoading]         = useState(false)
  const [selectedRestaurantId, setSelectedRestaurantId] = useState(null)
  const [selectedSlotId, setSelectedSlotId]     = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    partySize: '2',
    allowWaitlist: false,
  })
  const [result, setResult]             = useState(null)
  const [liveData, setLiveData]         = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Load restaurants on mount
  useEffect(() => {
    let cancelled = false
    setRestaurantsLoading(true)
    listRestaurants()
      .then((data) => { if (!cancelled) setRestaurants(data) })
      .catch(() => { if (!cancelled) setRestaurants([]) })
      .finally(() => { if (!cancelled) setRestaurantsLoading(false) })
    return () => { cancelled = true }
  }, [])

  // Load slots when restaurant selection changes
  useEffect(() => {
    if (!selectedRestaurantId) {
      setSlots([])
      return
    }
    let cancelled = false
    setSlotsLoading(true)
    listSlotsByRestaurant(selectedRestaurantId)
      .then((data) => { if (!cancelled) setSlots(data) })
      .catch(() => { if (!cancelled) setSlots([]) })
      .finally(() => { if (!cancelled) setSlotsLoading(false) })
    return () => { cancelled = true }
  }, [selectedRestaurantId])

  const selectedRestaurant = restaurants.find((r) => r.id === selectedRestaurantId) ?? null
  const selectedSlot       = slots.find((s) => s.id === selectedSlotId) ?? null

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
        publicLookupToken: null,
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
          {restaurantsLoading ? (
            <p style={{ fontFamily: 'var(--font-ui)', color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)' }}>
              Loading venues…
            </p>
          ) : (
            <RestaurantSelector
              restaurants={restaurants}
              selectedId={selectedRestaurantId}
              onSelect={handleSelectRestaurant}
            />
          )}
        </div>
      </section>

      {/* ── Step 2: Slot selector ── */}
      {selectedRestaurantId && (
        <section style={sectionLight}>
          <div className="sp-container">
            {slotsLoading ? (
              <p style={{ fontFamily: 'var(--font-ui)', color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)' }}>
                Loading available times…
              </p>
            ) : (
              <SlotSelector
                slots={slots}
                selectedSlotId={selectedSlotId}
                onSelect={handleSelectSlot}
              />
            )}
          </div>
        </section>
      )}

      {/* ── Step 3: Form ── */}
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

      {/* ── Result panel ── */}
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
