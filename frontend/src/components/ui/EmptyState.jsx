export default function EmptyState({
  title = 'Nothing here yet',
  message,
  action,
  className = '',
  style,
}) {
  return (
    <div
      className={className}
      style={{
        textAlign: 'center',
        padding: 'var(--space-16) var(--space-6)',
        ...style,
      }}
    >
      <p
        style={{
          fontFamily: 'var(--font-ui)',
          fontSize: 'var(--text-lg)',
          fontWeight: 600,
          color: 'var(--color-text-primary)',
          margin: '0 0 var(--space-2)',
        }}
      >
        {title}
      </p>

      {message && (
        <p
          style={{
            fontSize: 'var(--text-sm)',
            color: 'var(--color-text-secondary)',
            margin: '0 0 var(--space-6)',
            lineHeight: 1.5,
          }}
        >
          {message}
        </p>
      )}

      {action}
    </div>
  )
}
