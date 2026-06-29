const STATUS_STYLE = {
  Proposed: {
    color: 'var(--color-warning)',
    bg: 'var(--color-warning-bg)',
    border: '1px solid #D4A96A',
  },
  Planned: {
    color: 'var(--color-primary)',
    bg: 'rgba(224, 123, 57, 0.08)',
    border: '1px solid var(--future-card-border)',
  },
  'Not started': {
    color: 'var(--color-text-secondary)',
    bg: 'var(--color-bg-muted)',
    border: '1px solid var(--color-border)',
  },
}

export default function RoadmapCard({ item }) {
  const style = STATUS_STYLE[item.status] ?? STATUS_STYLE['Not started']

  return (
    <div
      style={{
        background: 'var(--color-surface)',
        border: '1px solid var(--future-card-border)',
        borderRadius: 'var(--card-radius)',
        boxShadow: 'var(--shadow-sm)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Warm accent top strip */}
      <div
        style={{
          height: 4,
          background: 'linear-gradient(90deg, var(--future-sunlight-gold), var(--future-card-border))',
        }}
      />

      <div
        style={{
          padding: 'var(--card-padding)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-4)',
          flex: 1,
        }}
      >
        {/* Header row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 'var(--space-3)',
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 'var(--text-xl)',
              fontWeight: 700,
              color: 'var(--future-sunlight-gold)',
              lineHeight: 1,
            }}
          >
            {item.number}
          </span>
          <span
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
              color: style.color,
              background: style.bg,
              border: style.border,
              borderRadius: 'var(--radius-pill)',
              padding: '2px var(--space-3)',
              whiteSpace: 'nowrap',
            }}
          >
            {item.status}
          </span>
        </div>

        {/* Title */}
        <h3
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-base)',
            fontWeight: 700,
            color: 'var(--color-text-primary)',
            margin: 0,
            lineHeight: 1.3,
          }}
        >
          {item.title}
        </h3>

        {/* Scope */}
        <p
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-sm)',
            color: 'var(--color-text-secondary)',
            lineHeight: 1.65,
            margin: 0,
            flex: 1,
          }}
        >
          {item.scope}
        </p>

        {/* Why it matters + Not yet */}
        <div
          style={{
            borderTop: '1px solid var(--future-card-border)',
            paddingTop: 'var(--space-4)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-3)',
          }}
        >
          <div>
            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--color-text-secondary)',
                margin: '0 0 var(--space-1)',
              }}
            >
              Why it matters
            </p>
            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-xs)',
                color: 'var(--color-text-secondary)',
                margin: 0,
                lineHeight: 1.55,
              }}
            >
              {item.whyItMatters}
            </p>
          </div>

          <div>
            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--color-text-secondary)',
                margin: '0 0 var(--space-1)',
              }}
            >
              Not yet implemented
            </p>
            <p
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 'var(--text-xs)',
                color: 'var(--color-text-secondary)',
                margin: 0,
                lineHeight: 1.55,
                fontStyle: 'italic',
              }}
            >
              {item.notYet}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
