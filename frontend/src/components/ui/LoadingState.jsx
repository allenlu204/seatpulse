export default function LoadingState({
  message = 'Loading…',
  className = '',
  style,
}) {
  return (
    <div
      className={className}
      role="status"
      aria-live="polite"
      style={{
        textAlign: 'center',
        padding: 'var(--space-16) var(--space-6)',
        color: 'var(--color-text-secondary)',
        ...style,
      }}
    >
      <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', margin: 0 }}>
        {message}
      </p>
    </div>
  )
}
