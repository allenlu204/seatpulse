import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { listMemberReservations, cancelMemberReservation } from '../api/memberReservations'
import { listRestaurants } from '../api/restaurants'
import StatusBadge from '../components/ui/StatusBadge'
import SectionHeader from '../components/ui/SectionHeader'
import EmptyState from '../components/ui/EmptyState'

function formatDateTime(iso) {
  if (!iso) return null
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export default function MemberReservations() {
  const { token, handleUnauthorized } = useAuth()
  const navigate = useNavigate()

  const [reservations, setReservations] = useState([])
  const [restaurants, setRestaurants]   = useState([])
  const [loading, setLoading]           = useState(true)
  const [loadError, setLoadError]       = useState(null)
  const [cancellingId, setCancellingId] = useState(null)
  const [cancelError, setCancelError]   = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setLoadError(null)

    const [resSettled, restSettled] = await Promise.allSettled([
      listMemberReservations(token),
      listRestaurants(),
    ])

    // Handle reservations (required)
    if (resSettled.status === 'rejected') {
      setLoadError('Connection error. Please check your connection and try again.')
      setLoading(false)
      return
    }

    const { status, body } = resSettled.value

    if (status === 401) {
      handleUnauthorized()
      navigate('/login', { replace: true })
      return
    }

    if (status === 200 && Array.isArray(body)) {
      setReservations(body)
    } else {
      setLoadError('Could not load your reservations. Please try again.')
    }

    // Handle restaurants (best-effort for display labels)
    if (restSettled.status === 'fulfilled' && Array.isArray(restSettled.value)) {
      setRestaurants(restSettled.value)
    }

    setLoading(false)
  }, [token, handleUnauthorized, navigate])

  useEffect(() => {
    let active = true
    loadData().catch(() => {
      if (active) setLoadError('Connection error. Please try again.')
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
      if (result.status === 200 && result.body) {
        setReservations((prev) => prev.map((r) => r.id === reservationId ? result.body : r))
        return
      }
      if (result.status === 401) {
        handleUnauthorized()
        navigate('/login', { replace: true })
        return
      }
      if (result.status === 404) {
        setCancelError('Reservation not found or already cancelled.')
        // Re-fetch to sync current server state
        const fresh = await listMemberReservations(token)
        if (fresh.status === 200 && Array.isArray(fresh.body)) {
          setReservations(fresh.body)
        }
        return
      }
      setCancelError('Could not cancel the reservation. Please try again.')
    } catch {
      setCancelError('Connection error. Please try again.')
    } finally {
      setCancellingId(null)
    }
  }

  function getRestaurantLabel(restaurantId) {
    const r = restaurants.find((r) => r.id === restaurantId)
    return r?.name ?? `Venue ${String(restaurantId).slice(0, 8)}…`
  }

  const sectionStyle = {
    background: 'var(--color-bg)',
    minHeight: '60vh',
    paddingTop: 'var(--space-16)',
    paddingBottom: 'var(--space-16)',
  }

  return (
    <div style={sectionStyle}>
      <div className="sp-container">
        <SectionHeader
          eyebrow="My Account"
          title="My Reservations"
          description="Your confirmed and waitlisted reservations."
          style={{ marginBottom: 'var(--space-8)' }}
        />

        {loading && (
          <p
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-sm)',
              color: 'var(--color-text-secondary)',
            }}
          >
            Loading your reservations…
          </p>
        )}

        {!loading && loadError && (
          <div
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-sm)',
              color: 'var(--color-danger)',
            }}
          >
            {loadError}
          </div>
        )}

        {!loading && !loadError && reservations.length === 0 && (
          <EmptyState
            title="No reservations yet"
            message="When you book a table, your reservations will appear here."
            action={
              <Link
                to="/reservation"
                style={{
                  color: 'var(--color-primary)',
                  fontWeight: 600,
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-sm)',
                }}
              >
                Make a reservation
              </Link>
            }
          />
        )}

        {cancelError && (
          <div
            style={{
              background: '#fef2f2',
              border: '1px solid #fca5a5',
              borderRadius: 'var(--radius-md)',
              padding: 'var(--space-3) var(--space-4)',
              marginBottom: 'var(--space-4)',
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-sm)',
              color: 'var(--color-danger)',
            }}
          >
            {cancelError}
          </div>
        )}

        {!loading && !loadError && reservations.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {reservations.map((r) => (
              <div
                key={r.id}
                style={{
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--card-radius)',
                  padding: 'var(--space-6)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-3)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 'var(--space-2)',
                  }}
                >
                  <StatusBadge status={r.status} />
                </div>

                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-base)',
                    fontWeight: 600,
                    color: 'var(--color-text-primary)',
                    margin: 0,
                  }}
                >
                  {getRestaurantLabel(r.restaurant_id)}
                </p>

                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-sm)',
                    color: 'var(--color-text-secondary)',
                    margin: 0,
                  }}
                >
                  {formatDateTime(r.starts_at)} – {formatDateTime(r.ends_at)}
                </p>

                <p
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: 'var(--text-xs)',
                    color: 'var(--color-text-secondary)',
                    margin: 0,
                  }}
                >
                  Booked {formatDateTime(r.created_at)}
                </p>

                {r.cancelled_at && (
                  <p
                    style={{
                      fontFamily: 'var(--font-ui)',
                      fontSize: 'var(--text-xs)',
                      color: 'var(--color-text-secondary)',
                      margin: 0,
                    }}
                  >
                    Cancelled {formatDateTime(r.cancelled_at)}
                  </p>
                )}

                {(r.status === 'confirmed' || r.status === 'waitlisted') && (
                  <div style={{ marginTop: 'var(--space-2)' }}>
                    <button
                      onClick={() => handleCancel(r.id)}
                      disabled={cancellingId === r.id}
                      style={{
                        fontFamily: 'var(--font-ui)',
                        fontSize: 'var(--text-sm)',
                        fontWeight: 600,
                        color: cancellingId === r.id ? 'var(--color-text-secondary)' : 'var(--color-danger)',
                        background: 'none',
                        border: '1px solid currentColor',
                        borderRadius: 'var(--radius-md)',
                        padding: '6px 14px',
                        cursor: cancellingId === r.id ? 'not-allowed' : 'pointer',
                        opacity: cancellingId === r.id ? 0.65 : 1,
                      }}
                    >
                      {cancellingId === r.id ? 'Cancelling…' : 'Cancel reservation'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
