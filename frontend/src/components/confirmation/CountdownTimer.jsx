import { useState, useEffect, useRef } from 'react'

function _serverOffset(serverNow) {
  return Date.parse(serverNow) - Date.now()
}

function _remaining(expiresAt, offsetMs) {
  return Date.parse(expiresAt) - (Date.now() + offsetMs)
}

function _format(ms) {
  if (ms <= 0) return '00:00'
  const totalSecs = Math.floor(ms / 1000)
  const mins = Math.floor(totalSecs / 60)
  const secs = totalSecs % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

/**
 * Displays a server-calibrated countdown to expiresAt.
 * serverOffsetMs = Date.parse(serverNow) - Date.now()
 * remainingMs    = Date.parse(expiresAt) - (Date.now() + serverOffsetMs)
 * Calls onExpire once when remaining reaches zero.
 * Cleans up the interval on unmount or when inputs change.
 */
export default function CountdownTimer({ serverNow, expiresAt, onExpire }) {
  const offsetRef   = useRef(0)
  const onExpireRef = useRef(onExpire)
  const [remainingMs, setRemainingMs] = useState(null)

  useEffect(() => { onExpireRef.current = onExpire }, [onExpire])

  useEffect(() => {
    if (!serverNow || !expiresAt) return

    offsetRef.current = _serverOffset(serverNow)
    const initial = _remaining(expiresAt, offsetRef.current)
    setRemainingMs(initial)

    if (initial <= 0) {
      onExpireRef.current?.()
      return
    }

    const id = setInterval(() => {
      const r = _remaining(expiresAt, offsetRef.current)
      setRemainingMs(r)
      if (r <= 0) {
        clearInterval(id)
        onExpireRef.current?.()
      }
    }, 1000)

    return () => clearInterval(id)
  }, [serverNow, expiresAt])

  if (remainingMs === null || !serverNow || !expiresAt) return null

  const expired = remainingMs <= 0
  const warning = !expired && remainingMs < 30_000

  return (
    <div
      role="timer"
      aria-live="polite"
      aria-atomic="true"
      aria-label={expired ? 'Time expired' : `${_format(remainingMs)} remaining`}
      style={{
        fontFamily:   'var(--font-mono, monospace)',
        fontSize:     'var(--text-2xl)',
        fontWeight:   700,
        letterSpacing: '0.08em',
        color: expired || warning
          ? 'var(--color-danger)'
          : 'var(--color-text-primary)',
      }}
    >
      {_format(remainingMs)}
    </div>
  )
}
