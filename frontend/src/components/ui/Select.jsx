export default function Select({
  id,
  name,
  label,
  helperText,
  error,
  disabled = false,
  value,
  onChange,
  placeholder,
  options = [],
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

      <div style={{ position: 'relative' }}>
        <select
          id={id}
          name={name}
          value={value}
          onChange={onChange}
          disabled={disabled}
          className={`sp-select${error ? ' sp-select--error' : ''}`}
          style={{
            height: 'var(--input-height)',
            border: '1.5px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            /* Extra right padding leaves room for the custom arrow */
            padding: '0 var(--space-10) 0 var(--space-4)',
            fontSize: 'var(--text-base)',
            fontFamily: 'var(--font-ui)',
            color: 'var(--color-text-primary)',
            background: disabled ? 'var(--color-bg-muted)' : 'var(--color-surface)',
            width: '100%',
            opacity: disabled ? 0.6 : 1,
            cursor: disabled ? 'not-allowed' : 'pointer',
            appearance: 'none',
            WebkitAppearance: 'none',
          }}
          {...rest}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map(({ value: v, label: l, disabled: optionDisabled }) => (
            <option key={v} value={v} disabled={optionDisabled}>
              {l}
            </option>
          ))}
        </select>

        {/* Custom dropdown indicator — pointer-events none so it doesn't intercept clicks */}
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: 'var(--space-4)',
            top: '50%',
            transform: 'translateY(-50%)',
            pointerEvents: 'none',
            fontSize: 10,
            color: 'var(--color-text-secondary)',
            lineHeight: 1,
          }}
        >
          ▾
        </span>
      </div>

      {(error || helperText) && (
        <p style={{ fontSize: 'var(--text-xs)', color: error ? 'var(--color-danger)' : 'var(--color-text-secondary)', margin: 0 }}>
          {error ?? helperText}
        </p>
      )}
    </div>
  )
}
