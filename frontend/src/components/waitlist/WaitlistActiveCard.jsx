import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../ui'

function _fmtDateTaipei(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-US', {
    timeZone: 'Asia/Taipei',
    weekday: 'short',
    month:   'short',
    day:     'numeric',
  })
}

function _fmtTimeTaipei(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('en-US', {
    timeZone: 'Asia/Taipei',
    hour:     '2-digit',
    minute:   '2-digit',
    hour12:   false,
  })
}

function _fmtDateTimeTaipei(iso) {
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

/**
 * Anonymous queue visualization: renders positions #1..#queuePosition.
 * Only the current user's own row (the last one) is identified — no other
 * customer's name, id, or timestamp is ever rendered, because the backend
 * does not expose that data (see docs/agents/final_ui_impl_functional_round2.md).
 */
function AnonymousQueueDetail({ queuePosition, createdAt }) {
  if (!Number.isInteger(queuePosition) || queuePosition < 1) {
    return (
      <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', margin: 0 }}>
        目前無法取得候位順序資訊。
      </p>
    )
  }

  const rows = Array.from({ length: queuePosition }, (_, i) => i + 1)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
      {rows.map((position) => {
        const isCurrentUser = position === queuePosition
        return (
          <div
            key={position}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-3)',
              padding: 'var(--space-2) var(--space-3)',
              background: isCurrentUser ? 'var(--color-warning-bg)' : 'var(--color-bg-muted)',
              border: isCurrentUser
                ? '1.5px solid var(--waitlist-sunlight-gold)'
                : '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize:   'var(--text-sm)',
                fontWeight: 700,
                color:      isCurrentUser ? 'var(--waitlist-sunlight-gold)' : 'var(--color-text-secondary)',
                minWidth:   '2.5ch',
              }}
            >
              #{position}
            </span>
            {isCurrentUser ? (
              <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 'var(--space-2)' }}>
                <span style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                  您的位置
                </span>
                {createdAt && (
                  <span style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', fontWeight: 400, color: 'var(--color-text-secondary)' }}>
                    · 建立於 {_fmtDateTimeTaipei(createdAt)}
                  </span>
                )}
              </span>
            ) : (
              <span style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
                候位中
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function WaitlistActiveCard({ r, restaurantLabel, isBusy, anyBusy, onCancel }) {
  const [expanded, setExpanded] = useState(false)
  const isPromoted = r.status === 'pending_confirmation' && r.promoted_from_waitlist_at != null

  return (
    <div
      className="wl-card"
      style={{
        background:    'var(--color-surface)',
        border:        '1px solid var(--color-border)',
        // Promoted cards get a distinct left accent border (a shape/position
        // cue, not just a color swap) in addition to their own message text
        // and confirm-styled button — never relying on color alone.
        borderLeft:    isPromoted ? '4px solid var(--waitlist-sunlight-gold)' : '1px solid var(--color-border)',
        borderRadius:  'var(--card-radius)',
        padding:       'var(--space-6)',
        display:       'flex',
        flexDirection: 'column',
        gap:           'var(--space-3)',
      }}
    >
      {isPromoted && (
        <p
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize:   'var(--text-sm)',
            fontWeight: 600,
            color:      'var(--color-primary)',
            margin:     0,
            lineHeight: 1.5,
          }}
        >
          恭喜您候補成功，可前往 Confirmation 頁面決定是否完成這筆訂單
        </p>
      )}

      <p className="wl-card__restaurant" style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--color-text-primary)', margin: 0 }}>
        {restaurantLabel}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(160px, 100%), 1fr))', gap: 'var(--space-3)' }}>
        <div>
          <p style={FIELD_LABEL_S}>Reservation date</p>
          <p style={FIELD_VALUE_S}>{_fmtDateTaipei(r.starts_at)}</p>
        </div>
        <div>
          <p style={FIELD_LABEL_S}>Time range</p>
          <p style={FIELD_VALUE_S}>{_fmtTimeTaipei(r.starts_at)} – {_fmtTimeTaipei(r.ends_at)}</p>
        </div>
        {/* Q91 (locked, Option A): party size is intentionally omitted for v1.
            party_size does not exist in the backend reservation model/schema
            (app/models/reservation.py, app/schemas/me_reservation.py) — no
            column, migration, request/response field, or placeholder text is
            added. See docs/agents/final_ui_impl_functional_round2.md. */}
        <div>
          <p style={FIELD_LABEL_S}>Status</p>
          <p style={FIELD_VALUE_S}>{isPromoted ? '候補成功，待確認' : '候位中'}</p>
        </div>
      </div>

      <div>
        <p style={FIELD_LABEL_S}>Created at (Asia/Taipei)</p>
        <p style={FIELD_VALUE_S}>{_fmtDateTimeTaipei(r.created_at)}</p>
      </div>

      {!isPromoted && (
        <div>
          <p style={FIELD_LABEL_S}>Queue position</p>
          <p style={FIELD_VALUE_S}>
            {Number.isInteger(r.queue_position) && r.queue_position >= 1
              ? `第 ${r.queue_position} 位`
              : '候位順序目前無法取得'}
          </p>
        </div>
      )}

      {!isPromoted && expanded && (
        <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 'var(--space-3)' }}>
          <AnonymousQueueDetail queuePosition={r.queue_position} createdAt={r.created_at} />
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', marginTop: 'var(--space-2)', alignItems: 'center' }}>
        {isPromoted ? (
          <Link
            to={`/confirmation?id=${encodeURIComponent(String(r.id))}`}
            className="wl-link-button"
            style={{
              fontFamily:     'var(--font-ui)',
              fontSize:       'var(--text-sm)',
              fontWeight:     600,
              color:          'var(--color-primary-fg)',
              background:     'var(--color-primary)',
              borderRadius:   'var(--radius-md)',
              padding:        '8px 16px',
              textDecoration: 'none',
              whiteSpace:     'nowrap',
            }}
          >
            查看確認頁面
          </Link>
        ) : (
          <>
            <Button variant="ghost" size="sm" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
              查看候位情況
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={isBusy || anyBusy}
              onClick={() => onCancel(r.id)}
              style={{ color: isBusy ? 'var(--color-text-secondary)' : 'var(--color-danger)' }}
            >
              {isBusy ? '取消中…' : '取消候補'}
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
