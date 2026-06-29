import { StatusBadge, SectionHeader, Button } from '../ui'

function QueueRow({ entry, isCurrentUser }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-4)',
        padding: 'var(--space-4) var(--space-5)',
        background: isCurrentUser ? 'var(--color-warning-bg)' : 'var(--color-surface)',
        border: isCurrentUser
          ? '1.5px solid var(--waitlist-sunlight-gold)'
          : '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        minWidth: 0,
      }}
    >
      {/* Position number */}
      <span
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: 'var(--text-xl)',
          fontWeight: 700,
          color: isCurrentUser ? 'var(--waitlist-sunlight-gold)' : 'var(--color-text-secondary)',
          lineHeight: 1,
          flexShrink: 0,
          minWidth: '2ch',
          textAlign: 'right',
        }}
      >
        #{entry.position}
      </span>

      {/* Name + queued label */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <p
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-sm)',
            fontWeight: isCurrentUser ? 600 : 500,
            color: 'var(--color-text-primary)',
            margin: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {entry.displayName}
          {isCurrentUser && (
            <span
              style={{
                marginLeft: 'var(--space-2)',
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                color: 'var(--waitlist-terracotta-accent)',
              }}
            >
              · You
            </span>
          )}
        </p>
        <p
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-xs)',
            color: 'var(--color-text-secondary)',
            margin: 0,
          }}
        >
          {entry.partySize} {entry.partySize === 1 ? 'guest' : 'guests'}
          {entry.queuedAtLabel && ` · joined ${entry.queuedAtLabel}`}
        </p>
      </div>

      {/* Status badge */}
      <StatusBadge status="waitlisted" />
    </div>
  )
}

export default function WaitlistQueue({ queue, submitted, currentUser, onReset }) {
  const currentUserPosition = queue.length + 1

  const currentUserEntry = submitted
    ? {
        id: 'wq-you',
        displayName: currentUser.name.trim() || 'You',
        partySize: parseInt(currentUser.partySize, 10),
        position: currentUserPosition,
        status: 'waitlisted',
        queuedAtLabel: 'just now',
      }
    : null

  const displayQueue = currentUserEntry ? [...queue, currentUserEntry] : queue

  return (
    <section
      style={{
        background: 'var(--color-bg)',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div className="sp-container">
        <SectionHeader
          eyebrow="FIFO queue"
          title={submitted ? `You are #${currentUserPosition} in the queue` : 'Current waitlist queue'}
          description={
            submitted
              ? `Your mock entry has been appended at position ${currentUserPosition}. The backend promotes the oldest entry first when a confirmed seat is released.`
              : 'These are the existing mock waitlist entries for this slot. FIFO — the oldest entry is always promoted first.'
          }
          style={{ marginBottom: 'var(--space-8)' }}
        />

        {/* FIFO label */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            marginBottom: 'var(--space-4)',
          }}
        >
          <span
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: 'var(--color-text-secondary)',
            }}
          >
            Queue order: oldest first
          </span>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 'var(--text-xs)',
              color: 'var(--color-text-secondary)',
            }}
          >
            ORDER BY created_at ASC, id ASC
          </span>
        </div>

        {/* Queue list */}
        <div
          style={{
            maxWidth: '560px',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-3)',
          }}
        >
          {displayQueue.map((entry) => (
            <QueueRow
              key={entry.id}
              entry={entry}
              isCurrentUser={submitted && entry.id === 'wq-you'}
            />
          ))}

          {submitted && (
            <div style={{ marginTop: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <p
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-text-secondary)',
                  margin: 0,
                  lineHeight: 1.5,
                }}
              >
                Mock note: in the real system, your position would be confirmed by the backend
                response. No real-time queue updates occur in this demo.
              </p>
              <Button variant="ghost" size="sm" onClick={onReset}>
                Reset mock entry
              </Button>
            </div>
          )}

          {!submitted && (
            <p
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: 'var(--text-xs)',
                color: 'var(--color-text-secondary)',
                margin: 'var(--space-2) 0 0',
                lineHeight: 1.5,
              }}
            >
              Fill in the form above to add your mock entry at position {currentUserPosition}.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
