export default function Card({
  children,
  header,
  footer,
  media,
  noPadding = false,
  className = '',
  style,
}) {
  return (
    <div
      className={className}
      style={{
        background: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--card-radius)',
        boxShadow: 'var(--shadow-md)',
        overflow: 'hidden',
        ...style,
      }}
    >
      {/* Full-bleed media area — no padding */}
      {media}

      {/* Optional header with bottom divider */}
      {header != null && (
        <div style={{ padding: 'var(--card-padding)', borderBottom: '1px solid var(--color-border)' }}>
          {header}
        </div>
      )}

      {/* Main body */}
      <div style={noPadding ? undefined : { padding: 'var(--card-padding)' }}>
        {children}
      </div>

      {/* Optional footer with top divider */}
      {footer != null && (
        <div style={{ padding: 'var(--card-padding)', borderTop: '1px solid var(--color-border)' }}>
          {footer}
        </div>
      )}
    </div>
  )
}
