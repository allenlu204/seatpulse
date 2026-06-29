/**
 * Data for the Future Vision page.
 *
 * All ROADMAP_ITEMS are proposed/not-started. None are implemented.
 * FOUNDATION_ITEMS reflect what is genuinely complete in the current milestone.
 * JMeter wording: designed expected outcomes only — run outputs expected under
 *   jmeter/results/ after executing the load test. Not claiming JMeter has passed.
 */

export const FOUNDATION_ITEMS = [
  {
    id: 'anti-oversell',
    label: 'Anti-oversell transaction',
    detail: 'SELECT … FOR UPDATE serializes concurrent reservation requests at the slot level.',
  },
  {
    id: 'idempotency',
    label: 'Idempotency replay',
    detail: 'Duplicate requests with the same idempotency key replay the existing record without inserting a duplicate.',
  },
  {
    id: 'cancellation',
    label: 'Cancellation semantics',
    detail: 'Confirmed cancellations release capacity. Waitlisted cancellations do not trigger promotion.',
  },
  {
    id: 'fifo-promotion',
    label: 'FIFO waitlist promotion',
    detail: 'Atomic promotion of the oldest waitlisted entry (ORDER BY created_at ASC, id ASC) on confirmed cancel.',
  },
  {
    id: 'db-invariant',
    label: 'DB invariant: confirmed_count ≤ capacity',
    detail: 'Diagnostic query returns (0 rows) — no slot has more confirmed reservations than its capacity.',
  },
  {
    id: 'pytest',
    label: 'pytest integration suite',
    detail: '19 passed, 1 warning — 5 test files covering concurrency, cancellation, idempotency, waitlist, and waitlist concurrency.',
  },
  {
    id: 'jmeter',
    label: 'JMeter load test plan',
    detail: 'Two designed scenarios (Scenario A and B). Run outputs expected under jmeter/results/ after executing the load test. Not claiming actual run results.',
    conservative: true,
  },
  {
    id: 'demo-console',
    label: 'Mock frontend demo console',
    detail: 'Home, Reservation, Waitlist, Confirmation, About, and Future pages — all using mock data, visualizing backend state transitions.',
  },
]

export const ROADMAP_ITEMS = [
  {
    id: 'api-connect',
    number: '01',
    status: 'Proposed',
    title: 'API integration for demo pages',
    scope: 'Connect the existing mock demo pages (Reservation, Waitlist, Confirmation) to the live FastAPI backend.',
    whyItMatters: 'Closes the loop between backend evidence and the demo console. Lets a viewer trigger real anti-oversell and FIFO promotion from the UI.',
    notYet: 'Default demo mode still uses mock data. Live mode now includes a limited POST /reservations integration (VITE_API_MODE=live); full live slot counts, reservation lookup, and evidence endpoints remain future work.',
  },
  {
    id: 'evidence-dashboard',
    number: '02',
    status: 'Proposed',
    title: 'Visual evidence dashboard',
    scope: 'Live pytest output, DB invariant result, and slot state panel surfaced in the demo console.',
    whyItMatters: 'Makes correctness evidence interactive and verifiable by the viewer rather than requiring them to read README separately.',
    notYet: 'Currently evidence is static text sourced from README. No backend polling or live result rendering.',
  },
  {
    id: 'demo-log',
    number: '03',
    status: 'Not started',
    title: 'Demo notification log',
    scope: 'A scrollable event log showing reservation state transitions (confirmed → cancelled → promoted) in sequence during a demo session.',
    whyItMatters: 'Makes the FIFO promotion and capacity semantics visible as a live event stream rather than static text.',
    notYet: 'No notification worker, no WebSocket, no event log. No backend event system exists.',
  },
  {
    id: 'admin-view',
    number: '04',
    status: 'Not started',
    title: 'Admin demo view',
    scope: 'A read-only admin panel showing slot capacity, confirmed count, and waitlist queue for all demo restaurants.',
    whyItMatters: 'Gives portfolio viewers a management perspective alongside the customer flow.',
    notYet: 'No admin backend. No auth. No admin API endpoints. Not within current scope.',
  },
  {
    id: 'deployment',
    number: '05',
    status: 'Planned',
    title: 'Deployment polish',
    scope: 'Dockerfile + docker-compose setup verified for clean one-command startup. README quickstart walkthrough tested.',
    whyItMatters: 'Reviewers should be able to run the full stack locally without manual setup steps.',
    notYet: 'Currently tested in development. Production deployment config and hosting are not finalized.',
  },
  {
    id: 'evidence-nav',
    number: '06',
    status: 'Proposed',
    title: 'README / evidence navigation polish',
    scope: 'README headers, evidence references, and demo console links aligned into a coherent reviewers-first reading path.',
    whyItMatters: 'Portfolio value depends on making evidence easy to find and verify — not just existing.',
    notYet: 'Currently README and About page are maintained separately. No automated cross-reference checks.',
  },
]

export const AI_WORKFLOW_ITEMS = [
  {
    id: 'spec-driven',
    label: 'Spec-driven development',
    detail: 'Prompts define scope, constraints, and acceptance criteria before implementation begins — reducing scope drift.',
  },
  {
    id: 'evidence-first',
    label: 'Evidence-first review',
    detail: 'Each implementation step is accompanied by explicit evidence requirements (tests pass, build succeeds, no backend touched).',
  },
  {
    id: 'prompt-checks',
    label: 'Prompt-based implementation checks',
    detail: 'Safety rules repeated at the top of each prompt ensure constraints are maintained across context boundaries.',
  },
  {
    id: 'regression-review',
    label: 'Regression-safe review process',
    detail: 'Each build result is compared against the previous module count and error count to catch accidental breakage.',
  },
  {
    id: 'future-hooks',
    label: 'Possible future: hooks / skills / subagents',
    detail: 'Automated pre-task scope validation, post-task evidence checks, and parallel review agents are future explorations — not implemented in this project.',
    isFuture: true,
  },
]

export const NOT_IMPLEMENTED = [
  'Full live API integration (live slot counts, reservation lookup, evidence endpoints)',
  'Real notification worker or event system',
  'Admin backend or admin API endpoints',
  'Authentication or user accounts',
  'Payment or checkout',
  'Maps or location features',
  'Reviews or ratings',
  'Production deployment or hosting',
  'Real restaurant search',
  'Recommendation system',
  'MCP, plugins, hooks, or subagent automation (in this project)',
  'Real-time WebSocket or server-sent events',
]
