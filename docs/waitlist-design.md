# Waitlist Design

## Goal

Support waitlisted reservations when a slot is full, without breaking the existing reservation correctness flow.

---

## API

`POST /reservations` behaviour:

| Condition | Result |
|---|---|
| capacity available | `confirmed` |
| capacity full + `allow_waitlist: false` | 409 `slot_full` |
| capacity full + `allow_waitlist: true` | `waitlisted` |
| waitlist count ≥ capacity + `allow_waitlist: true` | 409 `waitlist_full` |

Request body (waitlist-enabled):

```json
{
  "slot_id": "uuid",
  "customer_id": "uuid",
  "idempotency_key": "optional string",
  "allow_waitlist": true
}
```

---

## Waitlist Capacity

- MVP default waitlist capacity: **20**
- Implemented as a service-level constant: `DEFAULT_WAITLIST_CAPACITY = 20`
- When `waitlist` count already equals the capacity, new waitlist requests return **409 `waitlist_full`**
- Per-slot `waitlist_capacity` column is **out of scope** for MVP

---

## Waitlist Ordering

Promotion uses **deterministic FIFO**:

```
ORDER BY created_at ASC, id ASC
```

The earliest-created waitlisted reservation is always promoted first.

---

## Promotion Rule

When a `confirmed` reservation is cancelled:

1. Find the earliest `waitlisted` reservation for the same slot (`created_at ASC, id ASC`)
2. Re-verify the candidate's `status` is still `waitlisted` (guard against race)
3. If a candidate exists and is still `waitlisted`, update its status to `confirmed`
4. If no candidate exists, the slot simply becomes available again

---

## Cancel Before Promotion

- A `waitlisted` reservation may be cancelled by the customer at any time before promotion
- On cancellation: `status` → `cancelled`
- A `cancelled` reservation **cannot** be promoted — it is skipped entirely during candidate selection

---

## Cancel / Promotion Race Handling

Cancellation and promotion can race when a `confirmed` reservation is cancelled at the same moment a `waitlisted` candidate is being promoted.

Resolution:

- Both operations acquire the **same slot-level lock** (`SELECT ... FOR UPDATE` on `restaurant_slots`) before modifying any reservation
- After acquiring the lock, promotion **re-checks** the candidate's `status` is still `waitlisted` before committing
- If promotion committed first, a subsequent cancel request on the same reservation treats it as a `confirmed` cancellation
- This serialization prevents double-promotion and ensures at most one reservation is promoted per cancellation

---

## Transaction Rule

- All reservation state changes (create, cancel, promote) must hold a `SELECT ... FOR UPDATE` lock on the `restaurant_slots` row for the relevant slot
- The same slot lock covers the full operation: capacity/waitlist count check → status write → promotion (if applicable)
- Do **not** remove or weaken the existing `FOR UPDATE` on `restaurant_slots`

---

## Out of Scope (MVP)

- Per-slot configurable `waitlist_capacity` column
- Priority hash / weighted ordering
- Request-time ranking
- Payment-based priority
- Real notification worker (email/SMS/push on promotion)
- JMeter load test
- Admin waitlist management UI
- Complex pending-cancel mechanism
