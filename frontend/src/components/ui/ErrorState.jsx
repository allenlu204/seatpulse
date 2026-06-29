export default function ErrorState({
  title = 'Something went wrong',
  message,
  action,
  className = '',
  style,
}) {
  return (
    <div
      className={className}
      role="alert"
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
          color: 'var(--color-danger)',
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
