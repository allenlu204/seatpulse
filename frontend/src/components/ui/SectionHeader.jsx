export default function SectionHeader({
  eyebrow,
  title,
  description,
  align = 'left',
  className = '',
  style,
}) {
  const textAlign = align === 'center' ? 'center' : 'left'

  return (
    <div className={className} style={{ textAlign, ...style }}>
      {eyebrow && (
        <p
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-xs)',
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--color-primary)',
            margin: '0 0 var(--space-2)',
          }}
        >
          {eyebrow}
        </p>
      )}

      <h2
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: 'var(--text-2xl)',
          fontWeight: 700,
          color: 'var(--color-text-primary)',
          margin: 0,
          lineHeight: 1.2,
        }}
      >
        {title}
      </h2>

      {description && (
        <p
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-base)',
            color: 'var(--color-text-secondary)',
            margin: 'var(--space-4) 0 0',
            lineHeight: 1.6,
          }}
        >
          {description}
        </p>
      )}
    </div>
  )
}
