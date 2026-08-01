import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API_MODE }              from '../api/client'
import { listRestaurants, listSlotsByRestaurant } from '../api/restaurants'
import { createReservation }     from '../api/reservations'
import { createMemberReservation } from '../api/memberReservations'
import { useAuth }               from '../context/AuthContext'
import ReservationHero           from '../components/reservation/ReservationHero'
import RestaurantSelector        from '../components/reservation/RestaurantSelector'
import SlotSelector              from '../components/reservation/SlotSelector'
import ReservationForm           from '../components/reservation/ReservationForm'
import ReservationResultPanel    from '../components/reservation/ReservationResultPanel'
import Button                    from '../components/ui/Button'
import SectionHeader             from '../components/ui/SectionHeader'

const isLive = API_MODE === 'live'

export default function Reservation() {
  const { isAuthenticated, token, user, handleUnauthorized } = useAuth()
  const navigate = useNavigate()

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
      if (isAuthenticated) {
        // ── Authenticated path: POST /me/reservations ──
        let response
        try {
          response = await createMemberReservation(token, {
            slotId:        selectedSlot.id,
            idempotencyKey: crypto.randomUUID(),
            allowWaitlist: formData.allowWaitlist,
          })
        } catch (networkError) {
          setResult('error')
          setLiveData({
            outcome: 'error', reservation: null, publicLookupToken: null,
            isReplay: false, errorDetail: networkError.message, statusCode: null,
          })
          return
        }

        const { status, body } = response

        if (status === 201 || status === 200) {
          const envReservation = body?.reservation ?? null
          const envServerNow   = body?.server_now  ?? null
          if (envReservation?.status === 'pending_confirmation') {
            navigate(`/confirmation?id=${encodeURIComponent(String(envReservation.id))}`, {
              state: {
                reservationId: envReservation.id,
                reservation:   envReservation,
                serverNow:     envServerNow,
              },
            })
            return
          }
          if (envReservation?.status === 'waitlisted') {
            setResult('waitlisted')
            setLiveData({
              outcome: 'waitlisted', serverNow: envServerNow, reservation: envReservation,
              publicLookupToken: null, isReplay: status === 200, errorDetail: null, statusCode: status,
            })
            return
          }
          navigate('/account/reservations')
          return
        }

        if (status === 401) {
          handleUnauthorized()
          navigate('/login')
          return
        }

        // Business errors — show result panel inline
        const detail = body?.detail ?? 'error'
        let outcome = 'error'
        let errorDetail = null
        if (detail === 'slot_full')                  outcome = 'slot_full'
        else if (detail === 'waitlist_full')         outcome = 'waitlist_full'
        else if (detail === 'duplicate_active_reservation')
          errorDetail = 'You already have an active reservation for this time.'
        else if (detail === 'idempotency_key_conflict')
          errorDetail = 'This request could not be matched to the selected time. Please try again.'
        else
          errorDetail = 'Something went wrong. Please try again.'

        setResult(outcome)
        setLiveData({
          outcome, reservation: null, publicLookupToken: null,
          isReplay: false, errorDetail, statusCode: status,
        })

      } else {
        // ── Guest path: POST /reservations ──
        const res = await createReservation({
          slot:          selectedSlot,
          slotId:        selectedSlot.id,
          allowWaitlist: formData.allowWaitlist,
        })
        if (res.outcome === 'pending_confirmation' && res.publicLookupToken) {
          navigate(`/confirmation?token=${encodeURIComponent(res.publicLookupToken)}`)
          return
        }
        setResult(res.outcome)
        setLiveData(res)
      }
    } catch (unexpectedError) {
      setResult('error')
      setLiveData({
        outcome: 'error', reservation: null, publicLookupToken: null,
        isReplay: false, errorDetail: unexpectedError.message,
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

  // Waitlist disabled when slot state is already known to disallow it.
  // Live slots carry displayState='live_unknown' so this is false in practice.
  const waitlistDisabled = selectedSlot
    ? selectedSlot.displayState === 'full_no_waitlist' || selectedSlot.displayState === 'waitlist_full'
    : false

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
            {isAuthenticated ? (
              /* Member form: only fields sent to POST /me/reservations */
              <div style={{ maxWidth: 'var(--form-max-width)', marginInline: 'auto' }}>
                <SectionHeader
                  eyebrow="Step 3 of 3"
                  title="Confirm your reservation"
                  description={`Signed in as ${user?.email ?? ''}`}
                  style={{ marginBottom: 'var(--space-8)' }}
                />

                {/* Slot summary strip */}
                <div
                  style={{
                    background: 'var(--color-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--card-radius)',
                    padding: 'var(--space-4) var(--space-6)',
                    marginBottom: 'var(--space-8)',
                    display: 'flex',
                    gap: 'var(--space-8)',
                    flexWrap: 'wrap',
                  }}
                >
                  {[
                    { label: 'Time',     value: selectedSlot.timeLabel },
                    { label: 'Service',  value: selectedSlot.serviceLabel },
                    { label: 'Capacity', value: `${selectedSlot.capacity} seats` },
                  ].map(({ label, value }) => (
                    <div key={label}>
                      <p
                        style={{
                          fontFamily: 'var(--font-ui)',
                          fontSize: 'var(--text-xs)',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                          color: 'var(--color-text-secondary)',
                          margin: '0 0 2px',
                        }}
                      >
                        {label}
                      </p>
                      <p
                        style={{
                          fontFamily: 'var(--font-ui)',
                          fontSize: 'var(--text-sm)',
                          fontWeight: 500,
                          color: 'var(--color-text-primary)',
                          margin: 0,
                        }}
                      >
                        {value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Allow waitlist */}
                <div style={{ marginBottom: 'var(--space-6)' }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 'var(--space-3)',
                      cursor: waitlistDisabled ? 'not-allowed' : 'pointer',
                      opacity: waitlistDisabled ? 0.5 : 1,
                      userSelect: 'none',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={waitlistDisabled ? false : formData.allowWaitlist}
                      onChange={(e) =>
                        !waitlistDisabled && handleFormChange('allowWaitlist', e.target.checked)
                      }
                      disabled={waitlistDisabled}
                      style={{
                        marginTop: '2px',
                        width: '16px',
                        height: '16px',
                        flexShrink: 0,
                        accentColor: 'var(--color-primary)',
                        cursor: waitlistDisabled ? 'not-allowed' : 'pointer',
                      }}
                    />
                    <div>
                      <p
                        style={{
                          fontFamily: 'var(--font-ui)',
                          fontSize: 'var(--text-sm)',
                          fontWeight: 500,
                          color: 'var(--color-text-primary)',
                          margin: '0 0 2px',
                        }}
                      >
                        Join waitlist if slot is full
                      </p>
                      <p
                        style={{
                          fontFamily: 'var(--font-ui)',
                          fontSize: 'var(--text-xs)',
                          color: 'var(--color-text-secondary)',
                          margin: 0,
                          lineHeight: 1.5,
                        }}
                      >
                        {waitlistDisabled
                          ? 'Waitlist is not available for this slot.'
                          : "If checked and the slot is full, you'll be added to the waitlist."}
                      </p>
                    </div>
                  </label>
                </div>

                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  disabled={isSubmitting}
                  onClick={handleSubmit}
                  style={{ width: '100%', opacity: isSubmitting ? 0.65 : 1 }}
                >
                  {isSubmitting ? 'Submitting…' : 'Reserve my spot'}
                </Button>
              </div>
            ) : (
              /* Guest form: name, party size, allow waitlist */
              <ReservationForm
                slot={selectedSlot}
                formData={formData}
                onChange={handleFormChange}
                onSubmit={handleSubmit}
                isSubmitting={isSubmitting}
                isLive={isLive}
              />
            )}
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
            {isAuthenticated && (
              <p
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-sm)',
                  textAlign: 'center',
                  marginTop: 'var(--space-4)',
                }}
              >
                <Link
                  to="/account/reservations"
                  style={{ color: 'var(--color-primary)', fontWeight: 600 }}
                >
                  View my reservations →
                </Link>
              </p>
            )}
          </div>
        </section>
      )}
    </>
  )
}
