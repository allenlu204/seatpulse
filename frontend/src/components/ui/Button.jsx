const SIZE = {
  sm: { height: '36px', padding: '0 14px', fontSize: 'var(--text-sm)', borderRadius: 'var(--radius-md)' },
  md: { height: 'var(--button-height)', padding: '0 var(--space-6)', fontSize: 'var(--text-base)', borderRadius: 'var(--radius-md)' },
  lg: { height: '52px', padding: '0 var(--space-8)', fontSize: 'var(--text-lg)', borderRadius: 'var(--radius-lg)' },
}

const VARIANT = {
  primary: { background: 'var(--color-primary)', color: 'var(--color-primary-fg)', border: 'none' },
  ghost:   { background: 'transparent', color: 'var(--color-text-primary)', border: '1.5px solid var(--color-border)' },
  danger:  { background: 'var(--color-danger)', color: 'var(--color-danger-fg)', border: 'none' },
}

export default function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  onClick,
  children,
  className = '',
  style,
  leadingIcon,
  trailingIcon,
}) {
  const iconWrap = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 16, height: 16, flexShrink: 0 }

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`sp-btn sp-btn--${variant} ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 'var(--space-2)',
        fontFamily: 'var(--font-ui)',
        fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer',
        whiteSpace: 'nowrap',
        ...SIZE[size],
        ...VARIANT[variant],
        ...style,
      }}
    >
      {leadingIcon  && <span style={iconWrap} aria-hidden="true">{leadingIcon}</span>}
      {children}
      {trailingIcon && <span style={iconWrap} aria-hidden="true">{trailingIcon}</span>}
    </button>
  )
}
