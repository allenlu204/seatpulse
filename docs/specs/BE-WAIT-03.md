# BE-WAIT-03: Expose Trusted FIFO Queue Position for Waitlisted Reservations

## Status

`LOCKED`

## Spec Version

`v1`

## Constitution Commit

See `PROJECT_CONSTITUTION.md` (do not embed volatile hashes in specs).

## Dependencies

- BE-WAIT-02: Per-slot waitlist capacity and FIFO promotion to `pending_confirmation`
  — must be committed and passing before this spec begins.

---

## Goal

When a customer is waitlisted, they need to know their position in the queue
so they understand how long to expect to wait. The position must come from the
database, not from client-side ranking, so it is consistent across all sessions
and devices. Position 1 means the customer is next to be promoted.

---

## Out of Scope

- Persisting `queue_position` as a database column.
- Real-time push of position changes (WebSocket, SSE, polling endpoint).
- Exposing another customer's position to a different customer.
- Exposing `queue_position` for `pending_confirmation`, `confirmed`, or `cancelled` rows.
- Any change to the FIFO promotion logic or `waitlist_capacity` enforcement.
- Frontend implementation (covered by FE-MEMBER-01B).

---

## Domain Rules

From the Constitution (Section 2):
- `waitlisted` does NOT occupy capacity.
- FIFO promotion order: `created_at ASC, id ASC`.

Spec-specific rules:
- `queue_position` is computed at query time using a window function or
  correlated subquery partitioned by `slot_id`.
- The ordering for `queue_position` MUST match the FIFO promotion order exactly:
  `created_at ASC, id ASC` within `status = 'waitlisted'` rows for the same slot.
- Position begins at 1.
- `queue_position` is `null` for any non-waitlisted row.
- No cross-customer data may be returned: a guest lookup returns only the
  requesting token's own reservation and its position.

---

## State Transitions

No new state transitions. `queue_position` is a read-only computed value.

---

## API Contract

### GET /reservation-lookup/{public_lookup_token}

No change to endpoint path or existing fields.

Added field in `reservation` object:

```
queue_position: int | null
```

- `int` (≥ 1) when `status == "waitlisted"`.
- `null` when status is anything else.

The value reflects the row's position in the FIFO queue for its slot at the
moment the response is generated. It is not guaranteed to remain stable between
requests (other waitlisted rows may be cancelled or promoted).

### GET /me/reservations

No change to endpoint path or existing fields.

Each item in `items` gains:

```
queue_position: int | null
```

Same semantics as above.

### GET /me/reservations (status=pending_confirmation filter)

The existing filter logic (which persists expiry and then queries) is unchanged.
`queue_position` is null for all `pending_confirmation` rows.

---

## Transaction / Locking

`queue_position` is computed during a SELECT. No write occurs; no slot lock
is required. The value is computed from the live database state at response time.

Computation (conceptual — implementation may use any equivalent SQL):

```sql
SELECT
  r.*,
  CASE
    WHEN r.status = 'waitlisted' THEN
      ROW_NUMBER() OVER (
        PARTITION BY r.slot_id
        ORDER BY r.created_at ASC, r.id ASC
      )
    ELSE NULL
  END AS queue_position
FROM reservations r
WHERE r.id = :reservation_id   -- or WHERE r.customer_id = :owner_id
  AND r.status = 'waitlisted'  -- filter applied at outer level
```

For the member list query, the window function must be applied across all
waitlisted rows in the slot, not just the current customer's rows, so the
position is correct relative to the full queue.

**Implementation note:** Because `queue_position` is derived rather than
stored, `ReservationRead` and `MemberReservationRead` must expose it as a
property or be populated from a query result that includes it. The ORM model
must not add a mapped `Column` for this field.

---

## File Ownership

### Write (agent may create or modify)

- `app/schemas/reservation.py` — add `queue_position: int | None` to `ReservationRead`
- `app/schemas/me_reservation.py` — add `queue_position: int | None` to `MemberReservationRead`
- `app/services/reservation.py` — update `get_by_lookup_token` and `get_reservations_for_owner`
  to compute and attach `queue_position`
- `tests/test_be_wait_03.py` — new focused test file (create)

### Read Only (agent reads, must not modify)

- `app/models/reservation.py`
- `app/models/restaurant.py`
- `app/api/routers/reservation_lookup.py`
- `app/api/routers/me_reservations.py`
- `app/db.py`

### Forbidden (agent must not open or reference)

- `docs/api/openapi.json`
- `docs/19e4-evidence-report.md`
- `jmeter/` (all files)
- `scripts/load_test_19e4.py`
- `frontend/` (all files)

### Allowed Symbols

- `app.schemas.reservation.ReservationRead` — add one field `queue_position`
- `app.schemas.me_reservation.MemberReservationRead` — add one field `queue_position`
- `app.services.reservation.get_by_lookup_token` — attach computed `queue_position`
- `app.services.reservation.get_reservations_for_owner` — attach computed `queue_position`

---

## Acceptance Criteria

1. `GET /reservation-lookup/{token}` for a waitlisted reservation returns
   `queue_position: 1` when it is the only waitlisted row for its slot.
2. `GET /reservation-lookup/{token}` for the second-oldest waitlisted row
   in a two-waitlist slot returns `queue_position: 2`.
3. `GET /reservation-lookup/{token}` for a `pending_confirmation` row returns
   `queue_position: null`.
4. `GET /reservation-lookup/{token}` for a `confirmed` row returns
   `queue_position: null`.
5. `GET /reservation-lookup/{token}` for a `cancelled` row returns
   `queue_position: null`.
6. `GET /me/reservations` includes `queue_position` in every item; value matches
   the row's actual FIFO position for waitlisted rows.
7. After a waitlisted row is cancelled, the remaining row's `queue_position`
   decrements by 1 (position is recomputed live from DB state).
8. `queue_position` ordering matches FIFO promotion order: the row with
   `queue_position: 1` is the one `_promote_one_waitlisted` would promote next.
9. A guest cannot infer another customer's `queue_position` via the lookup endpoint.
10. No new `queue_position` column exists in the `reservations` table.

---

## Tests Required

```
test_queue_position_1_when_only_waitlisted
  Asserts: single waitlisted row has queue_position=1 via lookup endpoint

test_queue_position_increases_with_fifo_order
  Asserts: three waitlisted rows have positions 1, 2, 3 in created_at order

test_queue_position_null_for_pending_confirmation
  Asserts: pending_confirmation row returns queue_position=null

test_queue_position_null_for_confirmed
  Asserts: confirmed row returns queue_position=null

test_queue_position_null_for_cancelled
  Asserts: cancelled row returns queue_position=null

test_queue_position_updates_after_cancel
  Asserts: after cancelling position-1 row, former position-2 becomes position-1

test_queue_position_matches_promotion_target
  Asserts: row with queue_position=1 is the same row promoted by cancel of occupied seat

test_member_list_includes_queue_position
  Asserts: GET /me/reservations items include queue_position with correct values

test_guest_lookup_does_not_expose_other_customer_position
  Asserts: two different tokens for same slot each return their own queue_position only
```

---

## DB Invariants

After the full suite:

```sql
-- No queue_position column in reservations table
SELECT column_name FROM information_schema.columns
WHERE table_name = 'reservations' AND column_name = 'queue_position';
-- Expected: 0 rows

-- All waitlisted rows have unique (slot_id, queue_position) when computed
-- (verified indirectly by the FIFO ordering tests above)
```

---

## Evidence Required

- [ ] `pytest tests/test_be_wait_03.py -v` — all 9 tests pass
- [ ] `pytest tests/ -q` — 0 failures (baseline + 9 new)
- [ ] DB invariant: 0 rows for `queue_position` column query
- [ ] `git show --stat --oneline HEAD`

**Required commit message:**
```
feat(reservations): expose trusted FIFO queue_position for waitlisted rows

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
```

---

## Session Budget

Estimated effort: `M` (30–60 min)

No migration required. Schema changes are additive (new nullable field).
The main complexity is computing the window function correctly in the
service layer without introducing an N+1 query.

---

## Open Questions

None — spec is LOCKED.

---

## Related Commit

`3fa0cdd fix(reservations): persist expiry during member listing`
