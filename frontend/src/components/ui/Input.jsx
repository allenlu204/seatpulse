export default function Input({
  id,
  name,
  label,
  helperText,
  error,
  disabled = false,
  type = 'text',
  value,
  onChange,
  placeholder,
  className = '',
  style,
  ...rest
}) {
  return (
    <div className={className} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', ...style }}>
      {label != null && (
        <label
          htmlFor={id}
          style={{ fontSize: 'var(--text-sm)', fontWeight: 500, color: 'var(--color-text-primary)', userSelect: 'none' }}
        >
          {label}
        </label>
      )}

      <input
        id={id}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        disabled={disabled}
        placeholder={placeholder}
        className={`sp-input${error ? ' sp-input--error' : ''}`}
        style={{
          height: 'var(--input-height)',
          border: '1.5px solid var(--color-border)',
          borderRadius: 'var(--radius-md)',
          padding: '0 var(--space-4)',
          fontSize: 'var(--text-base)',
          fontFamily: 'var(--font-ui)',
          color: 'var(--color-text-primary)',
          background: disabled ? 'var(--color-bg-muted)' : 'var(--color-surface)',
          width: '100%',
          opacity: disabled ? 0.6 : 1,
          cursor: disabled ? 'not-allowed' : 'text',
        }}
        {...rest}
      />

      {(error || helperText) && (
        <p style={{ fontSize: 'var(--text-xs)', color: error ? 'var(--color-danger)' : 'var(--color-text-secondary)', margin: 0 }}>
          {error ?? helperText}
        </p>
      )}
    </div>
  )
}
