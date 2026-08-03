import { Button, Card, SectionHeader } from '../ui'

const TONE_BG = {
  sage: 'var(--venue-sage-gradient)',
  wood: 'var(--venue-wood-gradient)',
  sky:  'var(--venue-sky-gradient)',
}

export default function RestaurantSelector({ restaurants, selectedId, onSelect, onReset, resettable = true }) {
  const hasSelection = Boolean(selectedId)

  return (
    <div>
      <SectionHeader
        eyebrow="Step 1 of 3"
        title="Choose a venue"
        description="Choose a venue to see available reservation times."
        style={{ marginBottom: 'var(--space-10)' }}
      />

      {restaurants.length === 0 && (
        <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
          No reservation venues are available right now.
        </p>
      )}

      {/*
        Two layout modes, switched instantly on selection (CSS cannot transition
        display:grid → display:flex itself). The smooth "move to center / hide
        others" motion happens on each card's own opacity/transform/max-width,
        which *are* transitionable — native CSS transition only, no animation
        library.
      */}
      <div
        style={
          hasSelection
            ? { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 'var(--space-6)' }
            : { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: 'var(--space-6)' }
        }
      >
        {restaurants.map((r) => {
          const isSelected = r.id === selectedId
          const isHidden = hasSelection && !isSelected
          return (
            <div
              key={r.id}
              role="button"
              tabIndex={isHidden ? -1 : 0}
              aria-pressed={isSelected}
              aria-hidden={isHidden}
              onClick={() => { if (!isHidden) onSelect(r.id) }}
              onKeyDown={(e) => {
                if (isHidden) return
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(r.id)
                }
              }}
              style={{
                cursor: isHidden ? 'default' : 'pointer',
                borderRadius: 'var(--card-radius)',
                ...(hasSelection
                  ? {
                      flex: isHidden ? '0 1 0px' : '0 1 320px',
                      maxWidth: isHidden ? 0 : '360px',
                      // maxHeight:0 on hidden cards matters as much as maxWidth:0 —
                      // without it, a 0-width flex item still reports its normal
                      // content height (the Card's fixed-height media block plus
                      // text), which the flex row's default `align-items: stretch`
                      // then uses to size the *entire* row, leaving a large blank
                      // gap where the five invisible cards' full height still is.
                      maxHeight: isHidden ? 0 : 'none',
                      opacity: isHidden ? 0 : 1,
                      transform: isHidden ? 'scale(0.85)' : 'scale(1)',
                      overflow: 'hidden',
                      pointerEvents: isHidden ? 'none' : 'auto',
                      transition: 'opacity 0.25s ease, transform 0.25s ease, max-width 0.25s ease, max-height 0.25s ease',
                    }
                  : null),
              }}
            >
              <Card
                style={{
                  height: '100%',
                  border: isSelected
                    ? '2px solid var(--color-primary)'
                    : '1px solid var(--color-border)',
                  transition: 'border-color 0.15s',
                }}
                media={
                  <div
                    aria-hidden="true"
                    style={{
                      height: '120px',
                      background: TONE_BG[r.tone] ?? 'var(--color-bg-muted)',
                      position: 'relative',
                      overflow: 'hidden',
                      display: 'flex',
                      alignItems: 'flex-end',
                      padding: 'var(--space-3) var(--space-4)',
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(to bottom, transparent 40%, rgba(0,0,0,0.16) 100%)',
                        pointerEvents: 'none',
                      }}
                    />
                    <span
                      style={{
                        position: 'relative',
                        fontFamily: 'var(--font-ui)',
                        fontSize: 'var(--text-xs)',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        color: 'var(--color-secondary)',
                        background: 'rgba(255,255,255,0.82)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '2px 8px',
                      }}
                    >
                      {r.concept}
                    </span>
                  </div>
                }
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 'var(--space-3)',
                    }}
                  >
                    <h3
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 'var(--text-lg)',
                        fontWeight: 700,
                        color: 'var(--color-text-primary)',
                        margin: 0,
                        minWidth: 0,
                        overflowWrap: 'break-word',
                        wordBreak: 'break-word',
                      }}
                    >
                      {r.name}
                    </h3>
                    {isSelected && (
                      <span
                        style={{
                          fontFamily: 'var(--font-ui)',
                          fontSize: 'var(--text-xs)',
                          fontWeight: 600,
                          color: 'var(--color-primary)',
                          flexShrink: 0,
                        }}
                      >
                        Selected ✓
                      </span>
                    )}
                  </div>
                  <p
                    style={{
                      fontFamily: 'var(--font-ui)',
                      fontSize: 'var(--text-sm)',
                      color: 'var(--color-text-secondary)',
                      lineHeight: 1.55,
                      margin: 0,
                    }}
                  >
                    {r.description}
                  </p>
                </div>
              </Card>
            </div>
          )
        })}
      </div>

      {hasSelection && resettable && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 'var(--space-6)' }}>
          <Button type="button" variant="ghost" size="sm" onClick={onReset}>
            重新選擇餐廳
          </Button>
        </div>
      )}
    </div>
  )
}
