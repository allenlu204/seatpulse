/**
 * CapacityMeter — visual representation of confirmed reservations vs. slot capacity.
 *
 * Fill is calculated from confirmedCount / capacity only.
 * Waitlisted reservations are NEVER counted toward fill.
 * This mirrors the backend invariant: confirmed_count <= capacity.
 */
export default function CapacityMeter({
  capacity,
  confirmedCount,
  label,
  showRatio = true,
  className = '',
  style,
}) {
  // Capacity must be a positive number to be meaningful
  if (!capacity || capacity <= 0) return null

  const safeConfirmed = Math.max(confirmedCount ?? 0, 0)
  const clamped = Math.min(safeConfirmed, capacity)
  const pct = Math.round((clamped / capacity) * 100)

  const fillColor =
    pct >= 100 ? 'var(--color-danger)'
    : pct >= 80 ? 'var(--color-warning)'
    :              'var(--color-success)'

  const displayLabel =
    label !== undefined
      ? label
      : showRatio
        ? `${safeConfirmed} confirmed / ${capacity} capacity`
        : null

  return (
    <div className={className} style={{ width: '100%', ...style }}>
      {displayLabel && (
        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', margin: '0 0 var(--space-2)' }}>
          {displayLabel}
        </p>
      )}
      {/* Track */}
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={displayLabel ?? 'Slot capacity'}
        style={{ width: '100%', height: '8px', borderRadius: 'var(--radius-pill)', background: 'var(--color-border)', overflow: 'hidden' }}
      >
        {/* Fill */}
        <div
          style={{
            width: `${pct}%`,
            height: '100%',
            borderRadius: 'var(--radius-pill)',
            background: fillColor,
            transition: 'width 0.3s ease, background 0.3s ease',
          }}
        />
      </div>
    </div>
  )
}
