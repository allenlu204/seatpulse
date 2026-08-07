import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { listMemberReservations, cancelMemberReservation } from '../../api/memberReservations'
import { listRestaurants } from '../../api/restaurants'
import { SectionHeader, EmptyState } from '../ui'
import WaitlistActiveCard from './WaitlistActiveCard'

/**
 * FE-WAIT-02: real active-waitlist data for the authenticated member.
 *
 * Active area = reservations whose status is 'waitlisted', PLUS reservations
 * promoted from waitlist to 'pending_confirmation' (promoted_from_waitlist_at
 * != null) whose confirmation window has not yet expired, per the backend's
 * own server_now/expires_at — never a browser-computed deadline. Unrelated
 * direct pending_confirmation reservations (never on the waitlist) are
 * excluded. This mirrors the same data source and filtering primitives
 * frontend/src/routes/MemberReservations.jsx already uses (listMemberReservations,
 * listRestaurants, cancelMemberReservation) — no new endpoint, no second
 * source of truth.
 */
function _isActiveWaitlistItem(r, serverNowMs) {
  if (r.status === 'waitlisted') return true
  if (r.status === 'pending_confirmation' && r.promoted_from_waitlist_at != null) {
    if (!r.expires_at) return true
    return Date.parse(r.expires_at) > serverNowMs
  }
  return false
}

function _sortActive(list) {
  return [...list].sort((a, b) => {
    const ca = Date.parse(a.created_at), cb = Date.parse(b.created_at)
    if (ca !== cb) return ca - cb
    return String(a.id) < String(b.id) ? -1 : 1
  })
}

export default function MemberActiveWaitlist() {
  const { token, handleUnauthorized } = useAuth()
  const navigate = useNavigate()

  const [reservations, setReservations] = useState([])
  const [restaurants,  setRestaurants]  = useState([])
  const [loading,      setLoading]      = useState(true)
  const [loadError,    setLoadError]    = useState(null)
  const [cancellingId, setCancellingId] = useState(null)
  const [cancelError,  setCancelError]  = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setLoadError(null)

    const [resSettled, restSettled] = await Promise.allSettled([
      listMemberReservations(token),
      listRestaurants(),
    ])

    if (resSettled.status === 'rejected') {
      setLoadError('連線發生問題，請確認網路連線後再試一次。')
      setLoading(false)
      return
    }

    const { status, items, serverNow } = resSettled.value

    if (status === 401) {
      handleUnauthorized()
      navigate('/login', { replace: true })
      return
    }

    if (status === 200 && Array.isArray(items)) {
      const serverNowMs = serverNow ? Date.parse(serverNow) : Date.now()
      setReservations(items.filter((r) => _isActiveWaitlistItem(r, serverNowMs)))
    } else {
      setLoadError('無法載入您的候位資訊，請稍後再試。')
    }

    if (restSettled.status === 'fulfilled' && Array.isArray(restSettled.value)) {
      setRestaurants(restSettled.value)
    }

    setLoading(false)
  }, [token, handleUnauthorized, navigate])

  useEffect(() => {
    let active = true
    loadData().catch(() => {
      if (active) setLoadError('連線發生問題，請稍後再試。')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [loadData])

  async function handleCancel(reservationId) {
    if (cancellingId) return
    setCancellingId(reservationId)
    setCancelError(null)
    try {
      const result = await cancelMemberReservation(token, reservationId)
      if (result.ok) {
        // Existing member-reservation refresh pattern (frontend/src/routes/MemberReservations.jsx):
        // patch from the cancel response when present, otherwise refetch. Never
        // remove the card unless the API confirmed the cancellation succeeded.
        if (result.reservation) {
          setReservations((prev) => prev.filter((r) => r.id !== reservationId))
        } else {
          const fresh = await listMemberReservations(token)
          if (fresh.ok && Array.isArray(fresh.items)) {
            const serverNowMs = fresh.serverNow ? Date.parse(fresh.serverNow) : Date.now()
            setReservations(fresh.items.filter((r) => _isActiveWaitlistItem(r, serverNowMs)))
          }
        }
        return
      }
      if (result.errorCode === 'UNAUTHORIZED') {
        handleUnauthorized()
        navigate('/login', { replace: true })
        return
      }
      if (result.statusCode === 404) {
        setCancelError('找不到這筆候補訂位，可能已被取消。')
        const fresh = await listMemberReservations(token)
        if (fresh.ok && Array.isArray(fresh.items)) {
          const serverNowMs = fresh.serverNow ? Date.parse(fresh.serverNow) : Date.now()
          setReservations(fresh.items.filter((r) => _isActiveWaitlistItem(r, serverNowMs)))
        }
        return
      }
      setCancelError('取消候補失敗，請再試一次。')
    } catch {
      setCancelError('連線發生問題，請再試一次。')
    } finally {
      setCancellingId(null)
    }
  }

  function getRestaurantLabel(restaurantId) {
    const r = restaurants.find((r) => r.id === String(restaurantId))
    return r?.name ?? `Venue ${String(restaurantId).slice(0, 8)}…`
  }

  const active = _sortActive(reservations)

  return (
    <section
      className="wl-functional-area"
      style={{
        // Round 3A: same cream tone as WaitlistHero (which now sits directly
        // below this section) so the page background reads as one continuous
        // block, not a seam between two different tones.
        background: 'var(--waitlist-cream)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="Your waitlist"
          title="Active waitlist reservations"
          style={{ marginBottom: 'var(--space-8)' }}
        />

        {loading && (
          <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
            候位資訊載入中…
          </p>
        )}

        {!loading && loadError && (
          <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-danger)' }}>
            {loadError}
          </p>
        )}

        {cancelError && (
          <div
            style={{
              background:   '#fef2f2',
              border:       '1px solid #fca5a5',
              borderRadius: 'var(--radius-md)',
              padding:      'var(--space-3) var(--space-4)',
              marginBottom: 'var(--space-4)',
              fontFamily:   'var(--font-ui)',
              fontSize:     'var(--text-sm)',
              color:        'var(--color-danger)',
            }}
          >
            {cancelError}
          </div>
        )}

        {!loading && !loadError && (
          active.length === 0 ? (
            <EmptyState
              title="No active waitlist reservations"
              message="目前沒有候位中的訂位。"
            />
          ) : (
            <div className="wl-card-list" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {active.map((r) => (
                <WaitlistActiveCard
                  key={r.id}
                  r={r}
                  restaurantLabel={getRestaurantLabel(r.restaurant_id)}
                  isBusy={cancellingId === r.id}
                  anyBusy={Boolean(cancellingId)}
                  onCancel={handleCancel}
                />
              ))}
            </div>
          )
        )}
      </div>
    </section>
  )
}
