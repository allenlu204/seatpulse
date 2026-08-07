/**
 * Static evidence data for the About / Evidence page.
 *
 * Correctness evidence is described qualitatively (which behavior each test
 * file covers, against what environment) rather than as a hardcoded pass
 * count. A specific number sourced from one branch's test run goes stale the
 * moment coverage grows on another branch and is merged in — so this file
 * intentionally does not carry one. See docs/agents/final_ui_impl_visual_round3b.md
 * for the reproducibility check performed and why non-numeric wording was chosen.
 *
 * DB invariant: (0 rows) — a structural correctness result (the query
 * returning zero violating rows), not a test count, and safe to state as-is.
 * JMeter: scenarios and expected outcomes documented in README; actual run results
 *   Run outputs are expected under jmeter/results/ after executing the load test.
 *   Presented here as designed scenarios with expected behavior only.
 */

export const PYTEST_SUMMARY = {
  status: 'All automated tests passing',
  files: [
    { name: 'test_reservation_concurrency.py' },
    { name: 'test_reservation_cancellation.py' },
    { name: 'test_reservation_idempotency.py' },
    { name: 'test_reservation_waitlist.py' },
    { name: 'test_reservation_waitlist_concurrency.py' },
    { name: 'test_reservation_lookup_token.py' },
  ],
}

export const DB_INVARIANT = {
  label: 'DB invariant query',
  query: `SELECT rs.id, rs.capacity, COUNT(r.id) AS confirmed_count
FROM restaurant_slots rs
LEFT JOIN reservations r
  ON r.slot_id = rs.id AND r.status = 'confirmed'
GROUP BY rs.id, rs.capacity
HAVING COUNT(r.id) > rs.capacity;`,
  result: '(0 rows)',
  meaning:
    'Zero rows confirms confirmed_count ≤ capacity for every slot. Any returned row would indicate an anti-oversell invariant violation.',
}

export const EVIDENCE_CARDS = [
  {
    id: 'anti-oversell',
    number: '01',
    title: 'SELECT … FOR UPDATE anti-oversell',
    file: 'tests/test_reservation_concurrency.py',
    status: 'verified',
    description:
      'Concurrent reservation requests are serialized at the slot level by SELECT … FOR UPDATE. The lock is acquired before reading the confirmed count — no two threads can increment past capacity simultaneously.',
    keyBehavior: '100 concurrent requests → only 1 confirmed insert',
  },
  {
    id: 'cancellation',
    number: '02',
    title: 'Reservation cancellation',
    file: 'tests/test_reservation_cancellation.py',
    status: 'verified',
    description:
      'Cancelling a confirmed reservation releases capacity. Cancelling a waitlisted reservation does not trigger promotion. Cancelled status is preserved — it never counts toward confirmed capacity.',
    keyBehavior: 'Cancel confirmed → capacity freed; cancel waitlisted → no promotion',
  },
  {
    id: 'idempotency',
    number: '03',
    title: 'Idempotency replay',
    file: 'tests/test_reservation_idempotency.py',
    status: 'verified',
    description:
      'Duplicate requests carrying the same idempotency key replay the existing record (HTTP 200) without inserting a second reservation. The pre-check runs before the lock to reduce contention.',
    keyBehavior: 'Duplicate request → HTTP 200, existing record returned unchanged',
  },
  {
    id: 'waitlist',
    number: '04',
    title: 'FIFO waitlist promotion',
    file: 'tests/test_reservation_waitlist.py',
    status: 'verified',
    description:
      'Full slots with allow_waitlist=true create waitlisted reservations. When a confirmed reservation is cancelled, the oldest waitlisted entry is promoted atomically within the same transaction.',
    keyBehavior: 'Cancel confirmed → ORDER BY created_at ASC, id ASC → promote oldest',
  },
  {
    id: 'waitlist-concurrency',
    number: '05',
    title: 'Waitlist concurrency correctness',
    file: 'tests/test_reservation_waitlist_concurrency.py',
    status: 'verified',
    description:
      'Concurrent cancellation of confirmed and waitlisted reservations produces at most one promotion per released seat. No double-promotion under concurrent cancel race conditions.',
    keyBehavior: 'Concurrent cancel → at most one promotion per released confirmed seat',
  },
  {
    id: 'jmeter',
    number: '06',
    title: 'JMeter reservation load test',
    file: 'jmeter/reservation-load-test.jmx',
    status: 'designed',
    jmeterNote: true,
    description:
      'JMeter provides supplementary load evidence — not correctness proof. Two designed scenarios: Scenario A (100 concurrent users, capacity=1, waitlist off) and Scenario B (100 concurrent users, capacity=1, waitlist on).',
    keyBehavior:
      'Scenario A — expected: 1 confirmed, 99 slot_full · Scenario B — expected: 1 confirmed, ≤20 waitlisted, ≥79 waitlist_full',
  },
]

export const CORRECTNESS_PRINCIPLES = [
  {
    id: 'transaction-safety',
    number: '01',
    title: 'Transaction safety',
    body: 'Confirmed count is read and written inside a SELECT … FOR UPDATE transaction. Concurrent requests are serialized at the slot level — no two threads can increment the confirmed count past capacity simultaneously.',
    code: 'SELECT … FOR UPDATE ON restaurant_slots WHERE id = :slot_id',
  },
  {
    id: 'replay-safety',
    number: '02',
    title: 'Replay safety',
    body: 'Duplicate requests with the same idempotency key are detected before the lock is acquired. The existing reservation is returned unchanged — safe for network retries without creating duplicate records.',
    code: 'idempotency_key pre-check → return existing record (HTTP 200)',
  },
  {
    id: 'fair-promotion',
    number: '03',
    title: 'Fair FIFO promotion',
    body: 'When a confirmed reservation is cancelled, the backend selects the single oldest waitlisted entry by created_at ASC, id ASC and promotes it atomically within the same transaction. No skipping, no priority.',
    code: 'ORDER BY created_at ASC, id ASC LIMIT 1',
  },
  {
    id: 'capacity-invariant',
    number: '04',
    title: 'Capacity invariant',
    body: 'Waitlisted reservations never count toward confirmed capacity. The DB invariant query — confirmed_count > capacity — returns zero rows when the system is correct. This can be verified at any time.',
    code: 'HAVING COUNT(r.id) > rs.capacity → (0 rows)',
  },
]

export const DEMO_FLOW_PAGES = [
  {
    id: 'home',
    route: '/',
    label: 'Home',
    description:
      'Overview of SeatPulse. Entry point to the demo flow. Explains the backend correctness goal and links to each section.',
  },
  {
    id: 'reservation',
    route: '/reservation',
    label: 'Reservation',
    description:
      'Reservation flow — choose a venue, select a time, and submit. In live mode (VITE_API_MODE=live), creates real reservations via the backend and captures a public_lookup_token. In sample mode, simulates all four result states: confirmed, waitlisted, slot_full, waitlist_full.',
  },
  {
    id: 'waitlist',
    route: '/waitlist',
    label: 'Waitlist',
    description:
      'FIFO queue visualization — slot full panel, live guest/member waitlist join, anonymous queue-position display, promotion rule explanation, and capacity semantics.',
  },
  {
    id: 'confirmation',
    route: '/confirmation',
    label: 'Confirmation',
    description:
      'Reservation result review — in live mode with a public_lookup_token, fetches real reservation status and supports token-based cancellation. In sample mode, a scenario selector explores each result state. Not a payment page.',
  },
  {
    id: 'about',
    route: '/about',
    label: 'About',
    description:
      'Project philosophy, backend correctness evidence, architecture overview, demo restaurant capacity scenarios, and scope statement.',
  },
  {
    id: 'future',
    route: '/future',
    label: 'Future',
    description:
      'Current capability and future roadmap, kept clearly separate: a foundation list of what is already built, plus roadmap items explicitly labeled planned, proposed, or not started.',
  },
]

export const DEMO_SLOT_MAP = {
  'glasshouse-bistro': { slotId: 'gb-dinner-sat', representativeState: 'available' },
  'courtyard-table':   { slotId: 'ct-lunch-sat',  representativeState: 'full_waitlist_available' },
  'terrace-room':      { slotId: 'tr-dinner-sat',  representativeState: 'available' },
}
