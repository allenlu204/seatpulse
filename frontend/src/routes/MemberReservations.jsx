import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { listMemberReservations, cancelMemberReservation } from '../api/memberReservations'
import { listRestaurants } from '../api/restaurants'
import StatusBadge from '../components/ui/StatusBadge'
import SectionHeader from '../components/ui/SectionHeader'
import EmptyState from '../components/ui/EmptyState'
import '../styles/my-reservations.css'

const ACTIVE_STATUSES = new Set(['pending_confirmation', 'confirmed', 'waitlisted'])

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

function _cancelReasonLabel(reason) {
  if (reason === 'user_cancelled')       return '使用者取消'
  if (reason === 'confirmation_expired') return '等候確認逾時'
  return '—'
}

function _sortActive(list) {
  const pending = list
    .filter((r) => r.status === 'pending_confirmation')
    .sort((a, b) => {
      const ea = a.expires_at ? Date.parse(a.expires_at) : Infinity
      const eb = b.expires_at ? Date.parse(b.expires_at) : Infinity
      if (ea !== eb) return ea - eb
      const ca = Date.parse(a.created_at), cb = Date.parse(b.created_at)
      if (ca !== cb) return ca - cb
      return String(a.id) < String(b.id) ? -1 : 1
    })

  const waitlisted = list
    .filter((r) => r.status === 'waitlisted')
    .sort((a, b) => {
      const ca = Date.parse(a.created_at), cb = Date.parse(b.created_at)
      if (ca !== cb) return ca - cb
      return String(a.id) < String(b.id) ? -1 : 1
    })

  const confirmed = list
    .filter((r) => r.status === 'confirmed')
    .sort((a, b) => {
      const ca = a.confirmed_at ? Date.parse(a.confirmed_at) : -Infinity
      const cb = b.confirmed_at ? Date.parse(b.confirmed_at) : -Infinity
      if (ca !== cb) return cb - ca
      const cra = Date.parse(a.created_at), crb = Date.parse(b.created_at)
      if (cra !== crb) return crb - cra
      return String(a.id) < String(b.id) ? 1 : -1
    })

  return [...pending, ...waitlisted, ...confirmed]
}

const CARD_S = {
  background:    'var(--color-surface)',
  border:        '1px solid var(--color-border)',
  borderRadius:  'var(--card-radius)',
  padding:       'var(--space-6)',
  display:       'flex',
  flexDirection: 'column',
  gap:           'var(--space-3)',
}

const FIELD_LABEL_S = {
  fontFamily:    'var(--font-ui)',
  fontSize:      'var(--text-xs)',
  fontWeight:    600,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  color:         'var(--color-text-secondary)',
  margin:        '0 0 2px',
}

const FIELD_VALUE_S = {
  fontFamily: 'var(--font-ui)',
  fontSize:   'var(--text-sm)',
  fontWeight: 500,
  color:      'var(--color-text-primary)',
  margin:     0,
}

function ActiveCard({ r, restaurantLabel, isLatestConfirmed, cancellingId, onCancel }) {
  const isPending    = r.status === 'pending_confirmation'
  const isPromoted   = isPending && r.promoted_from_waitlist_at != null
  const isBusy       = cancellingId === r.id
  const anyCancelling = Boolean(cancellingId)
  const cancelLabel  = r.status === 'waitlisted' ? 'Cancel waitlist' : 'Cancel reservation'

  return (
    <div style={CARD_S}>
      {/* ACTION REQUIRED banner for pending */}
      {isPending && (
        <div style={{
          background:   '#FFF7ED',
          border:       '1px solid #FED7AA',
          borderRadius: 'var(--radius-md)',
          padding:      'var(--space-2) var(--space-4)',
        }}>
          <span style={{
            fontFamily:    'var(--font-ui)',
            fontSize:      'var(--text-xs)',
            fontWeight:    700,
            color:         '#92400E',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
          }}>
            ⚠ 需要您確認
          </span>
        </div>
      )}

      {/* Promoted-from-waitlist message */}
      {isPromoted && (
        <p className="mr-dynamic-text" style={{
          fontFamily: 'var(--font-ui)',
          fontSize:   'var(--text-sm)',
          fontWeight: 600,
          color:      'var(--color-primary)',
          margin:     0,
          lineHeight: 1.5,
        }}>
          候補名額已釋出，請在期限內完成確認
        </p>
      )}

      {/* Badge row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
        <StatusBadge status={r.status} />
      </div>

      {/* Restaurant */}
      <p className="mr-card__restaurant" style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--color-text-primary)', margin: 0 }}>
        {restaurantLabel}
      </p>

      {/* Date/time */}
      <p className="mr-dynamic-text" style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', margin: 0 }}>
        {_fmtTaipei(r.starts_at)} – {_fmtTaipei(r.ends_at)}
      </p>

      {r.status === 'waitlisted' && (
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', margin: 0 }}>
          候補中 —{' '}
          {r.queue_position != null
            ? `Position #${r.queue_position} in line`
            : '候位順序目前無法取得'}
        </p>
      )}

      {/* Pending deadline context — displayed via expires_at from server; no client-created timer */}
      {isPending && r.expires_at && (
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', margin: 0 }}>
          Confirm before: {_fmtTaipei(r.expires_at)}
        </p>
      )}

      {/* Actions */}
      <div className="mr-card__actions" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', marginTop: 'var(--space-2)', alignItems: 'center' }}>
        {isPending && (
          <Link
            to={`/confirmation?id=${encodeURIComponent(String(r.id))}`}
            style={{
              fontFamily:     'var(--font-ui)',
              fontSize:       'var(--text-sm)',
              fontWeight:     600,
              color:          'var(--color-primary)',
              border:         '1px solid var(--color-primary)',
              borderRadius:   'var(--radius-md)',
              padding:        '6px 14px',
              textDecoration: 'none',
              whiteSpace:     'nowrap',
            }}
          >
            查看確認頁面
          </Link>
        )}

        {r.status === 'confirmed' && isLatestConfirmed && (
          <Link
            to="/thanks"
            state={{ fromMember: true, reservation: r, restaurantLabel }}
            style={{
              fontFamily:     'var(--font-ui)',
              fontSize:       'var(--text-sm)',
              fontWeight:     600,
              color:          'var(--color-text-secondary)',
              border:         '1px solid var(--color-border)',
              borderRadius:   'var(--radius-md)',
              padding:        '6px 14px',
              textDecoration: 'none',
              whiteSpace:     'nowrap',
            }}
          >
            前往感謝頁面
          </Link>
        )}

        {/*
          cancelLabel intentionally stays English ("Cancel waitlist" /
          "Cancel reservation") — flow_member_waitlist_queue_position.spec.js
          asserts getByRole('button', { name: /cancel waitlist/i }) on this
          exact button. Both branches are kept in the same language for
          internal consistency of a single control (see the Round 3B report).
        */}
        <button
          onClick={() => onCancel(r.id)}
          disabled={isBusy || anyCancelling}
          style={{
            fontFamily:   'var(--font-ui)',
            fontSize:     'var(--text-sm)',
            fontWeight:   600,
            color:        isBusy ? 'var(--color-text-secondary)' : 'var(--color-danger)',
            background:   'none',
            border:       '1px solid currentColor',
            borderRadius: 'var(--radius-md)',
            padding:      '6px 14px',
            cursor:       (isBusy || anyCancelling) ? 'not-allowed' : 'pointer',
            opacity:      isBusy ? 0.65 : 1,
            whiteSpace:   'nowrap',
          }}
        >
          {isBusy ? 'Cancelling…' : cancelLabel}
        </button>
      </div>
    </div>
  )
}

function HistoryCard({ r, restaurantLabel }) {
  return (
    <div style={{ ...CARD_S, opacity: 0.85 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        <StatusBadge status={r.status} />
      </div>

      <p className="mr-card__restaurant" style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--color-text-primary)', margin: 0 }}>
        {restaurantLabel}
      </p>

      <p className="mr-dynamic-text" style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', margin: 0 }}>
        {_fmtTaipei(r.starts_at)} – {_fmtTaipei(r.ends_at)}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(160px, 100%), 1fr))', gap: 'var(--space-3)', marginTop: 'var(--space-1)' }}>
        {r.cancelled_at && (
          <div>
            <p style={FIELD_LABEL_S}>Cancelled</p>
            <p style={FIELD_VALUE_S}>{_fmtTaipei(r.cancelled_at)}</p>
          </div>
        )}
        <div>
          <p style={FIELD_LABEL_S}>Reason</p>
          <p style={FIELD_VALUE_S}>{_cancelReasonLabel(r.cancellation_reason)}</p>
        </div>
      </div>
    </div>
  )
}

export default function MemberReservations() {
  const { token, handleUnauthorized } = useAuth()
  const navigate = useNavigate()

  const [reservations, setReservations] = useState([])
  const [restaurants,  setRestaurants]  = useState([])
  const [loading,      setLoading]      = useState(true)
  const [loadError,    setLoadError]    = useState(null)
  const [cancellingId, setCancellingId] = useState(null)
  const [cancelError,  setCancelError]  = useState(null)
  const [showHistory,  setShowHistory]  = useState(false)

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

    const { status, items } = resSettled.value

    if (status === 401) {
      handleUnauthorized()
      navigate('/login', { replace: true })
      return
    }

    if (status === 200 && Array.isArray(items)) {
      setReservations(items)
    } else {
      setLoadError('無法載入您的訂位，請再試一次。')
    }

    if (restSettled.status === 'fulfilled' && Array.isArray(restSettled.value)) {
      setRestaurants(restSettled.value)
    }

    setLoading(false)
  }, [token, handleUnauthorized, navigate])

  useEffect(() => {
    let active = true
    loadData().catch(() => {
      if (active) setLoadError('連線發生問題，請再試一次。')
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
        if (result.reservation) {
          setReservations((prev) =>
            prev.map((r) => r.id === reservationId ? result.reservation : r)
          )
        } else {
          const fresh = await listMemberReservations(token)
          if (fresh.ok && Array.isArray(fresh.items)) setReservations(fresh.items)
        }
        return
      }
      if (result.errorCode === 'UNAUTHORIZED') {
        handleUnauthorized()
        navigate('/login', { replace: true })
        return
      }
      if (result.statusCode === 404) {
        setCancelError('找不到此訂位，可能已被取消。')
        const fresh = await listMemberReservations(token)
        if (fresh.ok && Array.isArray(fresh.items)) setReservations(fresh.items)
        return
      }
      setCancelError('取消失敗，請再試一次。')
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

  // Derived — separated from render for clarity
  const active = _sortActive(reservations.filter((r) => ACTIVE_STATUSES.has(r.status)))
  const history = reservations
    .filter((r) => r.status === 'cancelled')
    .sort((a, b) => {
      const ca = a.cancelled_at ? Date.parse(a.cancelled_at) : 0
      const cb = b.cancelled_at ? Date.parse(b.cancelled_at) : 0
      return cb - ca
    })
  // Latest confirmed = first in confirmed_at DESC order (first confirmed in sorted active)
  const latestConfirmedId = active.find((r) => r.status === 'confirmed')?.id ?? null

  return (
    <div style={{ background: 'var(--color-bg)', minHeight: '60vh', paddingTop: 'var(--space-16)', paddingBottom: 'var(--space-16)' }}>
      <div className="sp-container">
        <SectionHeader
          eyebrow="My Account"
          title="My Reservations"
          description="Active reservations and cancellation history."
          style={{ marginBottom: 'var(--space-8)' }}
        />

        {loading && (
          <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
            訂位資訊載入中…
          </p>
        )}

        {!loading && loadError && (
          <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-danger)' }}>
            {loadError}
          </p>
        )}

        {cancelError && (
          <div style={{
            background:   '#fef2f2',
            border:       '1px solid #fca5a5',
            borderRadius: 'var(--radius-md)',
            padding:      'var(--space-3) var(--space-4)',
            marginBottom: 'var(--space-4)',
            fontFamily:   'var(--font-ui)',
            fontSize:     'var(--text-sm)',
            color:        'var(--color-danger)',
          }}>
            {cancelError}
          </div>
        )}

        {!loading && !loadError && (
          <>
            {/* ── Active section ── */}
            <div style={{ marginBottom: 'var(--space-8)' }}>
              <p style={{
                fontFamily:    'var(--font-ui)',
                fontSize:      'var(--text-xs)',
                fontWeight:    600,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color:         'var(--color-text-secondary)',
                margin:        '0 0 var(--space-4)',
              }}>
                Active
              </p>

              {active.length === 0 ? (
                <EmptyState
                  title="No active reservations"
                  message="您目前沒有待確認、已確認或候位中的訂位。"
                  action={
                    <Link
                      to="/reservation"
                      style={{
                        color:      'var(--color-primary)',
                        fontWeight: 600,
                        fontFamily: 'var(--font-ui)',
                        fontSize:   'var(--text-sm)',
                      }}
                    >
                      立即預約
                    </Link>
                  }
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                  {active.map((r) => (
                    <ActiveCard
                      key={r.id}
                      r={r}
                      restaurantLabel={getRestaurantLabel(r.restaurant_id)}
                      isLatestConfirmed={r.id === latestConfirmedId}
                      cancellingId={cancellingId}
                      onCancel={handleCancel}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* ── History section ── */}
            <div>
              <button
                className="mr-history-toggle"
                onClick={() => setShowHistory((v) => !v)}
                aria-expanded={showHistory}
                style={{
                  fontFamily:   'var(--font-ui)',
                  fontSize:     'var(--text-sm)',
                  fontWeight:   600,
                  color:        'var(--color-text-secondary)',
                  background:   'none',
                  border:       '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  padding:      '8px 16px',
                  cursor:       'pointer',
                  marginBottom: showHistory ? 'var(--space-4)' : 0,
                }}
              >
                {showHistory ? '隱藏歷史紀錄' : '顯示歷史紀錄'}
              </button>

              {showHistory && (
                <>
                  {history.length === 0 ? (
                    <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', margin: 0 }}>
                      目前沒有已取消的訂位紀錄。
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                      {history.map((r) => (
                        <HistoryCard
                          key={r.id}
                          r={r}
                          restaurantLabel={getRestaurantLabel(r.restaurant_id)}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
