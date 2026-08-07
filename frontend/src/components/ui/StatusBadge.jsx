const STATUS_CONFIG = {
  pending_confirmation: {
    label:  'Pending',
    bg:     '#EBF0FD',
    text:   '#2D4DB0',
    border: '#A8BBEE',
  },
  confirmed: {
    label: 'Confirmed',
    bg:     'var(--badge-confirmed-bg)',
    text:   'var(--badge-confirmed-text)',
    border: 'var(--badge-confirmed-border)',
  },
  waitlisted: {
    label: 'Waitlisted',
    bg:     'var(--badge-waitlisted-bg)',
    text:   'var(--badge-waitlisted-text)',
    border: 'var(--badge-waitlisted-border)',
  },
  cancelled: {
    label: 'Cancelled',
    bg:     'var(--badge-cancelled-bg)',
    text:   'var(--badge-cancelled-text)',
    border: 'var(--badge-cancelled-border)',
  },
  slot_full: {
    label: 'Slot Full',
    bg:     'var(--badge-slot-full-bg)',
    text:   'var(--badge-slot-full-text)',
    border: 'var(--badge-slot-full-border)',
  },
  waitlist_full: {
    label: 'Waitlist Full',
    bg:     'var(--badge-waitlist-full-bg)',
    text:   'var(--badge-waitlist-full-text)',
    border: 'var(--badge-waitlist-full-border)',
  },
}

export default function StatusBadge({ status, className = '', style }) {
  const config = STATUS_CONFIG[status]

  if (!config) {
    if (import.meta.env.DEV) {
      console.warn(`StatusBadge: unknown status "${status}". Allowed: ${Object.keys(STATUS_CONFIG).join(', ')}`)
    }
    return null
  }

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        height: '24px',
        padding: '0 10px',
        borderRadius: 'var(--radius-pill)',
        border: `1px solid ${config.border}`,
        background: config.bg,
        color: config.text,
        fontSize: 'var(--text-xs)',
        fontWeight: 600,
        fontFamily: 'var(--font-ui)',
        whiteSpace: 'nowrap',
        lineHeight: 1,
        ...style,
      }}
    >
      {config.label}
    </span>
  )
}
