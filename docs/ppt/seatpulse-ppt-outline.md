# SeatPulse — Current State and Next Phase

Portfolio PPTX outline · 12 slides · Generated 2026-06-29
File: `docs/ppt/seatpulse-current-state-and-next-phase.pptx`

---

## Content rules

| Safe claims | Unsafe / do not claim |
|---|---|
| pytest 19 passed, 1 warning | Specific JMeter numbers as the sole correctness proof |
| SELECT … FOR UPDATE prevents oversell | Production readiness |
| DB invariant query returns 0 rows | LINE Pay is integrated |
| FIFO promotion is atomic and deterministic | Google Sheets enforces capacity |
| Frontend is a demo console | Prompt 18 is complete |
| Cancellation semantics are backend-enforced | Internal payment / checkout / refund |
| Live POST /reservations integration available via VITE_API_MODE=live | Full live integration is complete |

---

## Slides

---

### Slide 1 — Title

**Section:** (title)
**Title:** SeatPulse
**Subtitle:** Correctness-first restaurant reservation and waitlist backend
**Tags:** FastAPI · PostgreSQL · Docker · High-concurrency reservation correctness

**Speaker note:**
SeatPulse is a backend-first portfolio project demonstrating how transaction correctness prevents overselling under concurrent load. The frontend demo console visualizes backend decisions rather than replacing them.

---

### Slide 2 — Problem

**Section:** Product
**Title:** Restaurant reservations fail when concurrency is ignored

**Bullets:**
- Multiple users can request the last seat simultaneously
- Naive CRUD allows slot overselling — confirmed count exceeds capacity
- Waitlist promotion must be fair, deterministic, and atomic
- Demo value comes from proving correctness, not just showing screens

**Speaker note:**
The core problem is not the UI; it's the correctness guarantee under concurrent load. Every design decision in SeatPulse is traceable back to this constraint.

---

### Slide 3 — Product Positioning

**Section:** Product
**Title:** What SeatPulse is

**Body (italic):**
SeatPulse is a practical restaurant reservation and waitlist system powered by a correctness-first FastAPI + PostgreSQL backend.

**Bullets:**
- Customer-facing reservation and waitlist flow
- Backend owns all capacity accounting and state transitions
- Frontend visualizes backend decisions and evidence
- Not a marketplace, not a payment app

**Speaker note:**
SeatPulse is deliberately scoped. It is not a booking aggregator or payment processor. The frontend is a demo console, not a production consumer app.

---

### Slide 4 — Backend Architecture

**Section:** Backend
**Title:** Backend architecture

**Bullets:**
- FastAPI API layer → PostgreSQL transaction boundary
- restaurant_slots table is the capacity source of truth
- Reservation statuses: confirmed · waitlisted · cancelled
- slot_full and waitlist_full are creation outcomes — not persisted statuses
- Docker Compose local environment

**Speaker note:**
The key architectural choice is keeping state transitions in PostgreSQL behind a row lock. FastAPI handles routing and schema validation; it does not own correctness — the database transaction does.

---

### Slide 5 — Anti-Oversell Strategy

**Section:** Backend
**Title:** Anti-oversell strategy

**Bullets:**
- SELECT … FOR UPDATE locks the restaurant_slots row for the duration of the transaction
- Idempotency pre-check runs before slot_full / duplicate checks
- Only confirmed reservations count toward the slot capacity
- Insert (confirmed or waitlisted) runs inside the same transaction as the lock
- DB invariant: confirmed_count ≤ capacity — enforced on every write

**Speaker note:**
The idempotency pre-check is positioned before slot_full checks to ensure a replay of the same request returns the existing record rather than triggering a new insert or a 409.

---

### Slide 6 — Cancellation and FIFO Promotion

**Section:** Backend
**Title:** Cancellation and FIFO promotion

**Bullets:**
- Cancelling a confirmed reservation releases one confirmed seat
- Oldest waitlisted entry may be promoted — ORDER BY created_at ASC, id ASC
- Promotion is atomic within the same transaction as the cancellation
- Cancelling a waitlisted reservation does not trigger promotion
- Cancel endpoint (POST /reservations/{id}/cancel) returns the cancelled record only

**Speaker note:**
The promotion ordering guarantee (FIFO, not random) is what makes the waitlist fair. Atomicity ensures a cancelled seat is never left unoccupied when a valid waitlisted entry exists.

---

### Slide 7 — Evidence

**Section:** Evidence
**Title:** Correctness evidence

**Bullets:**
- pytest integration suite: 19 passed, 1 warning
- 5 test files: concurrency, idempotency, cancellation, waitlist, waitlist concurrency
- DB invariant query: confirmed_count ≤ capacity — expected result: 0 rows
- JMeter load test plan included as supplementary evidence — not the sole correctness proof
- pytest concurrency and idempotency tests are the primary evidence

**Speaker note:**
JMeter provides load evidence but does not replace pytest as the correctness proof. The DB invariant check is an independent verification: if any confirmed_count ever exceeded capacity, it would appear here.

---

### Slide 8 — Frontend Demo Console

**Section:** Frontend
**Title:** Frontend demo console

**Bullets:**
- Home — product entry with CapacityMeter overview and venue selector
- Reservation — 3-step flow: choose venue → pick slot → submit / view result
- Waitlist — FIFO queue display and waitlist promotion explanation
- Confirmation — mock/hybrid scenario selector with backend semantics
- About/Evidence — pytest results, DB invariant, architecture overview
- Future Roadmap — honest proposed / planned / not-started distinction

**Speaker note:**
The frontend is React + Vite + Tailwind CSS v3. It uses a mock-first adapter pattern: VITE_API_MODE=live activates limited real POST /reservations calls; most pages remain mock/hybrid.

---

### Slide 9 — Prompt Progress (12–17)

**Section:** Frontend
**Title:** Frontend completion: Prompts 12–17

**Bullets:**
- Prompt 12: Mock API adapter skeleton and repository pattern
- Prompt 13: Product positioning pivot — reservation system first
- Prompt 14: Backend API contract audit and gap documentation
- Prompt 15: Limited live POST /reservations integration (VITE_API_MODE=live)
- Prompt 16: Cancellation and FIFO waitlist promotion demo flow
- Prompt 17: CSS-based venue visual placeholders — no external image dependencies

**Speaker note:**
Each prompt is a scoped, verifiable deliverable. Prompt 14 (contract audit) is particularly important: it documented gaps between the backend and the frontend mock data before any live integration was attempted.

---

### Slide 10 — Current Limitations

**Section:** Current State
**Title:** Current limitations — honest assessment

**Bullets:**
- Confirmation page is mock/hybrid — GET /reservations/{id} does not exist
- SlotRead response lacks confirmed_count / waitlisted_count — CapacityMeter stays mock
- Mock slot IDs are slugs, not UUIDs — end-to-end live create → cancel is blocked
- Frontend still needs real backend slot UUIDs for full live integration
- Google Sheets, notification outbox, deployment/security QA: planned, not complete

**Speaker note:**
These gaps are documented in apiContractNotes.js and futureRoadmap.js. The frontend does not hide them — it labels them as known limitations in the demo console itself.

---

### Slide 11 — Next Phase (Prompts 19–23)

**Section:** Next Phase
**Title:** Next phase — Prompts 19–23

**Bullets:**
- Prompt 19: Reservation lookup + secure cancel token
- Prompt 20: Google Sheets reservation operations mirror (lightweight back-office view)
- Prompt 21: Google Sheets restaurant / slot schedule import or sync
- Prompt 22: External payment and notification boundary design
- Prompt 23: Deployment, security, and operational QA

**Speaker note:**
Google Sheets, if integrated, would be a lightweight operations view — not a capacity source of truth. LINE Pay would remain merchant-handled; SeatPulse does not process card data, invoices, or refunds.

---

### Slide 12 — Reviewer Summary

**Section:** Summary
**Title:** Reviewer-friendly summary

**Bullets:**
- SeatPulse demonstrates transaction-safe reservation creation under concurrency
- PostgreSQL row locks (SELECT … FOR UPDATE) prevent slot overselling
- Waitlist promotion is FIFO and deterministic — enforced by the backend
- Evidence: pytest correctness tests + DB invariant checks + JMeter supplementary
- Frontend is a demo console — it visualizes backend correctness honestly

**Speaker note:**
The one-sentence summary: SeatPulse proves that a reservation system can stay correct under concurrent load, and shows its work — through tests, DB invariants, and an honest demo console.

---

## Design notes

- **Color palette:** navy `#1E2330` (dark slides), ivory `#FAFAF8` (light slides), orange `#E07B39` (accents)
- **Font guidance:** display/serif for titles, sans-serif for body, monospace for code references
- **Footer:** "SeatPulse — correctness-first reservation backend" on every slide
- **Section labels:** uppercase eyebrows — Product · Backend · Evidence · Frontend · Current State · Next Phase · Summary
- **No external images used** — abstract geometric layout only
- **Tone:** practical, evidence-first, honest — no overclaiming

---

*Generated by `scripts/ppt/generate_seatpulse_ppt.py`*
