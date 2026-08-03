import { useState, useEffect, useMemo } from 'react'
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
import Select                    from '../components/ui/Select'
import EmptyState                from '../components/ui/EmptyState'

const isLive = API_MODE === 'live'

/**
 * Local-calendar-day key for a slot's `startsAt` ISO timestamp.
 *
 * Timezone strategy: uses the browser's local Date getters (getFullYear /
 * getMonth / getDate), never a UTC getter and never a substring of the raw
 * ISO string — a substring of `starts_at` (which is UTC) would shift the
 * calendar day for any user not on UTC+0 (e.g. a 23:00 UTC slot is already
 * "tomorrow" for UTC+2 users). This key is the single source of truth for
 * grouping slots into dates and for matching the date dropdown's value.
 */
function toLocalDateKey(isoString) {
  const d = new Date(isoString)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function toLocalDateLabel(isoString) {
  return new Date(isoString).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

export default function Reservation() {
  const { isAuthenticated, token, user, handleUnauthorized } = useAuth()
  const navigate = useNavigate()

  const [restaurants, setRestaurants]           = useState([])
  const [restaurantsLoading, setRestaurantsLoading] = useState(true)
  const [slots, setSlots]                       = useState([])
  const [slotsLoading, setSlotsLoading]         = useState(false)
  const [selectedRestaurantId, setSelectedRestaurantId] = useState(null)
  const [selectedSlotId, setSelectedSlotId]     = useState(null)
  // User-chosen local date key (YYYY-MM-DD). null = no explicit override yet,
  // so the earliest available date (dateGroups[0]) is used — see effectiveDate.
  const [selectedDate, setSelectedDate]         = useState(null)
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

  // Group the already-fetched slots by local calendar date. The backend
  // returns every slot for the restaurant unfiltered (~42 per restaurant in
  // the demo seed: 7 days × 6 daily time ranges) — this is why "too many"
  // times appear without this grouping step. Filtering happens entirely
  // client-side over data already returned by GET /restaurants/{id}/slots;
  // no new backend call or field is required.
  const dateGroups = useMemo(() => {
    const map = new Map()
    for (const s of slots) {
      if (!s.startsAt) continue
      const key = toLocalDateKey(s.startsAt)
      if (!map.has(key)) map.set(key, { key, label: toLocalDateLabel(s.startsAt) })
    }
    return [...map.values()].sort((a, b) => a.key.localeCompare(b.key))
  }, [slots])

  // Resolved date: the user's explicit choice if it's still valid for the
  // current slot set, otherwise the earliest available date. Deriving this
  // instead of storing it means restaurant switches (which reset
  // selectedDate to null) re-default automatically once slots load, with no
  // extra effect and no flash of the unfiltered list.
  const effectiveDate = (selectedDate && dateGroups.some((g) => g.key === selectedDate))
    ? selectedDate
    : (dateGroups[0]?.key ?? null)

  const slotsForDate = useMemo(
    () => (effectiveDate ? slots.filter((s) => s.startsAt && toLocalDateKey(s.startsAt) === effectiveDate) : []),
    [slots, effectiveDate]
  )

  function handleSelectRestaurant(id) {
    setSelectedRestaurantId(id)
    setSelectedSlotId(null)
    setSelectedDate(null)
    setResult(null)
    setLiveData(null)
  }

  // Local-only reset: restores the six-restaurant view. Never calls a cancel
  // endpoint or mutates any backend reservation — this only clears local
  // selection state used to drive the restaurant/date/slot UI.
  //
  // Guarded while `result` is set: a result can represent a real,
  // backend-persisted outcome (e.g. 'waitlisted') that the guest/member has
  // no other way to see again (guests have no account view). Silently
  // clearing it here would look like the reset undid or cancelled that
  // reservation, when the backend record is untouched. The restaurant
  // selector hides the reset control under the same condition (see
  // `resettable` prop below) so this is defense in depth, not the only guard.
  function handleResetRestaurant() {
    if (result) return
    setSelectedRestaurantId(null)
    setSelectedSlotId(null)
    setSelectedDate(null)
    setResult(null)
    setLiveData(null)
  }

  function handleSelectDate(dateKey) {
    setSelectedDate(dateKey)
    // Selecting a dropdown/time-block is a single shared handler (handleSelectSlot)
    // reading/writing selectedSlotId, so the dropdown and the time-block grid stay
    // in sync automatically. Here we only clear the slot if it no longer belongs
    // to the newly chosen date.
    if (selectedSlotId) {
      const stillValid = slots.some(
        (s) => s.id === selectedSlotId && s.startsAt && toLocalDateKey(s.startsAt) === dateKey
      )
      if (!stillValid) setSelectedSlotId(null)
    }
  }

  // Single handler shared by the time-block grid and the time dropdown —
  // this is what keeps selectedSlotId synchronized between the two (API-SLOT-02).
  function handleSelectSlot(id) {
    const target = slots.find((s) => s.id === id)

    // State C (isWaitlistFull) can never be selected — via block click,
    // keyboard, or a disabled dropdown option. This is defense in depth:
    // SlotSelector already blocks the click/keyboard path and the dropdown
    // option is rendered disabled, so this only matters if either is
    // bypassed by stale state or a future caller.
    if (target?.isWaitlistFull) return

    setSelectedSlotId(id)
    setResult(null)
    setLiveData(null)

    // allow_waitlist synchronization: selecting a State B (canJoinWaitlist)
    // slot auto-enables the existing allowWaitlist field; selecting any
    // other selectable slot (State A) resets it, so a directly reservable
    // slot never silently inherits a stale allowWaitlist=true left over from
    // a previous State-B selection. No second request field is introduced —
    // this only ever writes the pre-existing formData.allowWaitlist value
    // that already flows into the POST payload unchanged.
    setFormData((prev) => ({ ...prev, allowWaitlist: Boolean(target?.canJoinWaitlist) }))
  }

  // Safety net: if the slot list is refetched and the currently selected
  // slot has since become State C (isWaitlistFull), clear the now-invalid
  // selection rather than leaving an unsubmittable slot selected.
  useEffect(() => {
    if (selectedSlotId && selectedSlot?.isWaitlistFull) {
      setSelectedSlotId(null)
      setFormData((prev) => ({ ...prev, allowWaitlist: false }))
    }
  }, [slots, selectedSlotId, selectedSlot])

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

  // Waitlist disabled exactly when the selected slot is State C (isWaitlistFull) —
  // read directly from the backend/mock-fixture field, not re-derived from counts.
  const waitlistDisabled = Boolean(selectedSlot?.isWaitlistFull)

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
              onReset={handleResetRestaurant}
              resettable={!result}
            />
          )}
        </div>
      </section>

      {/* ── Step 2: Date + time selection ──
          One heading now covers the date picker, time dropdown, and the
          slot grid as a single cohesive step (previously SlotSelector had
          its own separate "Step 2 of 3" heading below the date/time
          controls, which read as two disconnected steps). */}
      {selectedRestaurantId && (
        <section style={sectionLight}>
          <div className="sp-container">
            <SectionHeader
              eyebrow="Step 2 of 3"
              title="Select a time slot"
              description="Pick a date, then choose one of that day's time slots below."
              style={{ marginBottom: 'var(--space-10)' }}
            />

            {slotsLoading ? (
              <p style={{ fontFamily: 'var(--font-ui)', color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)' }}>
                Loading available times…
              </p>
            ) : (
              <>
                {dateGroups.length > 0 && (
                  <div
                    style={{
                      background: 'var(--color-surface)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--card-radius)',
                      padding: 'var(--space-6)',
                      marginBottom: 'var(--space-8)',
                    }}
                  >
                    <p
                      style={{
                        fontFamily: 'var(--font-ui)',
                        fontSize: 'var(--text-xs)',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        color: 'var(--color-text-secondary)',
                        margin: '0 0 var(--space-4)',
                      }}
                    >
                      Date &amp; Time
                    </p>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 'var(--space-4)',
                        maxWidth: '520px',
                      }}
                    >
                      <Select
                        id="reservation-date"
                        label="Date"
                        value={effectiveDate ?? ''}
                        onChange={(e) => handleSelectDate(e.target.value)}
                        options={dateGroups.map((g) => ({ value: g.key, label: g.label }))}
                        style={{ flex: '1 1 200px' }}
                      />
                      <Select
                        id="reservation-time"
                        label="Time"
                        value={selectedSlotId ?? ''}
                        onChange={(e) => handleSelectSlot(e.target.value)}
                        placeholder="選擇時段"
                        disabled={slotsForDate.length === 0}
                        options={slotsForDate.map((s) => ({
                          value: s.id,
                          label: s.isWaitlistFull
                            ? `${s.timeLabel} · ${s.serviceLabel}（候補已滿）`
                            : `${s.timeLabel} · ${s.serviceLabel}`,
                          disabled: Boolean(s.isWaitlistFull),
                        }))}
                        style={{ flex: '1 1 200px' }}
                      />
                    </div>
                  </div>
                )}

                {slotsForDate.length > 0 ? (
                  <SlotSelector
                    slots={slotsForDate}
                    selectedSlotId={selectedSlotId}
                    onSelect={handleSelectSlot}
                  />
                ) : (
                  <EmptyState
                    title="沒有可預約的時段"
                    message="請選擇其他日期，或稍後再試。"
                  />
                )}
              </>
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
