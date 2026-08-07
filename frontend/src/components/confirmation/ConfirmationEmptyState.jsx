/**
 * Shared "designed empty state" card for the Confirmation route — used for
 * the no-routing-signal state (Confirmation.jsx), and the not-found /
 * no-pending / load-error states (PendingConfirmationView.jsx). Presentational
 * only; callers own all copy and links.
 */
export default function ConfirmationEmptyState({ title, description, actions }) {
  return (
    <div className="cf-empty-card">
      <p className="cf-empty-card__title">{title}</p>
      {description && <p className="cf-empty-card__desc">{description}</p>}
      {actions && <div className="cf-empty-card__actions">{actions}</div>}
    </div>
  )
}
