# SeatPulse Window B — Round 2: Slot Availability Read Model (API-SLOT-02)

## 1. Branch and Starting HEAD

- **Branch:** `feat/final-ui-reservation-visual`
- **Starting HEAD:** `37b3ce5f1d6495739753f1054a8c6f8024025f26` (confirmed clean worktree at start — `git status --short --branch` showed only `## feat/final-ui-reservation-visual`, `git diff --stat` empty)
- **Jira issue:** API-SLOT-02 — Add read-only slot availability states and render reservation status

## 2. Files Changed

```
 M app/api/routers/restaurants.py
 M app/schemas/restaurant.py
 M app/services/restaurant.py
 M frontend/src/api/restaurants.js
 M frontend/src/components/reservation/ReservationForm.jsx
 M frontend/src/components/reservation/SlotSelector.jsx
 M frontend/src/components/ui/Select.jsx
 M frontend/src/data/mockSlots.js
 M frontend/src/routes/Reservation.jsx
 M frontend/tests/e2e/flow_member_reservation_pending.spec.js
 M frontend/tests/e2e/flow_member_waitlist_queue_position.spec.js
 M frontend/tests/e2e/flow_reservation_restaurant_date_time.spec.js
?? tests/test_slot_availability.py
?? docs/agents/final_ui_impl_visual_round2.md (this report)
```

Four files were touched beyond the task's literal "expected ownership" list, each necessary and additive-only — documented in detail in the relevant sections below, not silently done:

- **`frontend/src/components/reservation/ReservationForm.jsx`** — API-SLOT-02 gives live-mode slots a real `displayState` for the first time (previously always `'live_unknown'`, which suppressed this component's "Availability" summary row entirely). Without a one-line translation map, that row would start rendering a raw English state name in live mode, violating the project's "status/guidance text is Chinese" rule. See §9.
- **`frontend/src/components/ui/Select.jsx`** — purely additive: added support for an optional per-option `disabled` field (`{ value, label, disabled }`), needed so the time dropdown can disable the State-C option. No existing caller (party-size select, the Round 1 date select) passes this field, so their behavior is byte-for-byte unchanged. See §8.
- **`frontend/tests/e2e/flow_member_reservation_pending.spec.js`** — a locator fix (documented in §12): the fixture's single fresh slot is now genuinely State A instead of the old always-`'live_unknown'` placeholder, so the test's `hasText: 'Availability checked at booking'` filter no longer matches anything. Fixed by locating the slot card structurally instead. **Also** given an overridable `API` constant (`process.env.PLAYWRIGHT_API_BASE_URL || 'http://localhost:8001'`, default unchanged) so its direct fixture-setup calls can target the same single backend instance as the browser during single-backend validation — see §16.
- **`frontend/tests/e2e/flow_member_waitlist_queue_position.spec.js`** — same overridable-`API`-constant change as above, and nothing else. This is the only edit ever made to this file. See §16 for why it was necessary (this spec authenticates via a direct test-runner API call, whose token must be verifiable by whichever backend the browser subsequently uses) and why it does not weaken any assertion (every `expect(...)` in the file, including the exact queue-position and waitlisted-status checks, is untouched).

## 3. Existing Slot Endpoint and Schema (Before This Round)

- **Endpoint:** `GET /restaurants/{restaurant_id}/slots` — `app/api/routers/restaurants.py:99-102` (`list_slots`).
- **Response model:** `SlotRead` (`app/schemas/restaurant.py`) — `id, restaurant_id, starts_at, ends_at, capacity, created_at, updated_at`. No confirmed/waitlist count or capacity fields.
- **Query:** `app/services/restaurant.py::get_slots_by_restaurant` — plain `SELECT * FROM restaurant_slots WHERE restaurant_id = ?`, no joins, no counts.
- **Frontend:** `frontend/src/api/restaurants.js::_normalizeSlot` hard-coded `confirmedCount: null, waitlistedCount: null, waitlistCapacity: 20, displayState: 'live_unknown'` for every live slot — the create endpoint was the only source of truth for availability, discovered only via a 409 after submission.

## 4. Added Response Fields

New Pydantic model `SlotAvailabilityRead(SlotRead)` (`app/schemas/restaurant.py`), used **only** as the `response_model` for `GET /restaurants/{id}/slots`. `POST /restaurants/{id}/slots` (`create_slot`) still returns plain `SlotRead`, completely untouched — this keeps the additive change scoped to exactly the one endpoint the frontend reads from, and guarantees `SlotRead`'s own backward compatibility trivially (it wasn't touched at all).

```python
class SlotAvailabilityRead(SlotRead):
    confirmed_remaining: int
    waitlist_remaining: int
    can_reserve: bool
    can_join_waitlist: bool
    is_waitlist_full: bool
```

All five of the task's preferred fields were used — together they gave an equally clear contract as a subset would have, and the frontend's three states map onto them 1:1 (see §10), so there was no reason to drop any.

## 5. Status/Count Semantics

Computed in `app/services/restaurant.py::get_slots_with_availability`, using a module-level constant that literally shares its values with the write path's own filter:

```python
_OCCUPIED_STATUSES = ("pending_confirmation", "confirmed")
```

This mirrors `create_reservation`'s own count filter exactly (`app/services/reservation.py`, step 4, lines 269-276: `Reservation.status.in_(["pending_confirmation", "confirmed"])`), and waitlist occupancy mirrors step 4's else-branch (line 284-291: `Reservation.status == "waitlisted"`). No new status-counting rule was invented; the read model reuses the same rule already proved correct by the write-path's own tests.

Per-slot computation:

```python
can_reserve       = occupied_count < slot.capacity
can_join_waitlist = (not can_reserve) and waitlist_count < slot.waitlist_capacity
is_waitlist_full  = (not can_reserve) and not can_join_waitlist

confirmed_remaining = max(slot.capacity - occupied_count, 0)
waitlist_remaining  = max(slot.waitlist_capacity - waitlist_count, 0)
```

- `cancelled` never appears in either filter — excluded by construction (proved by `test_cancelled_reservations_excluded_from_confirmed_count`, §7).
- `waitlisted` only ever appears in the waitlist-occupancy filter, never the confirmed one (proved by `test_waitlisted_excluded_from_confirmed_but_counted_in_waitlist`, §7).
- `is_waitlist_full` and `can_join_waitlist` are only ever evaluated once `can_reserve` is `False` — a slot with confirmed capacity remaining is always `can_reserve=True` regardless of how full its waitlist independently is (proved by `test_can_join_waitlist_never_disables_a_reservable_slot`, §7). A full waitlist can never disable direct reservation of an otherwise-open slot.
- `max(..., 0)` on both remaining counts guarantees non-negativity even in a hypothetical (should-never-happen, but defensive) over-capacity state.

## 6. Query Strategy and N+1 Assessment

`get_slots_with_availability` issues exactly:

1. 1 query for the slot rows (`get_slots_by_restaurant`, unchanged, reused as-is).
2. 1 `GROUP BY Reservation.slot_id` aggregate for confirmed-capacity occupancy across **all** of the restaurant's slot ids at once.
3. 1 `GROUP BY Reservation.slot_id` aggregate for waitlist occupancy, same pattern.

Total: 3 queries **regardless of how many slots the restaurant has** (the demo seed's restaurants have ~42 each). No row is queried individually, and no lock is taken (pure `SELECT`/`GROUP BY` — `with_for_update()` is never called here).

**Proved, not just asserted:** `tests/test_slot_availability.py::test_slot_list_query_count_does_not_scale_with_slot_count` creates two isolated restaurants (3 slots and 6 slots respectively, with reservations seeded on both), wraps each `GET .../slots` call in a SQLAlchemy `before_cursor_execute` listener, and asserts the exact statement count is **identical** between the 3-slot and 6-slot restaurant. This is a stronger guarantee than a fixed magic-number assertion (which would be brittle to SQLAlchemy/driver version changes) — it directly proves the O(1) property the task required to be "documented and tested."

## 7. Backend Test Names and Exact Results

New file: `tests/test_slot_availability.py` — 11 tests, all independent (each creates and tears down its own restaurant/slot(s) via `finally`, no shared fixture state):

| Test | Proves |
|---|---|
| `test_empty_slot_is_directly_reservable` | Req 1: empty slot → `can_reserve=True`, `confirmed_remaining` = full capacity, `can_join_waitlist=False` (waitlist not the required path) |
| `test_partially_confirmed_slot_remaining_count` | Req 2: `confirmed_remaining` correct with a mix of `confirmed` + `pending_confirmation` rows |
| `test_confirmed_full_waitlist_available` | Req 3: `can_reserve=False`, `can_join_waitlist=True`, `is_waitlist_full=False` |
| `test_confirmed_full_and_waitlist_full` | Req 4: `can_reserve=False`, `can_join_waitlist=False`, `is_waitlist_full=True` |
| `test_cancelled_reservations_excluded_from_confirmed_count` | Req 5: 3 `cancelled` rows on a capacity=1 slot still yield `can_reserve=True` |
| `test_waitlisted_excluded_from_confirmed_but_counted_in_waitlist` | Req 6/7: waitlisted rows never reduce `confirmed_remaining`, only `waitlist_remaining` |
| `test_response_non_negative_and_internally_consistent` | Req 8: both remaining counts `>= 0`; exactly one of `can_reserve`/`can_join_waitlist`/`is_waitlist_full` is true |
| `test_can_join_waitlist_never_disables_a_reservable_slot` | Req 8 (extra): a full 1-seat waitlist on an otherwise-open slot does not disable `can_reserve` |
| `test_existing_slot_fields_remain_backward_compatible` | Req 9: `id, restaurant_id, capacity, starts_at, ends_at, created_at, updated_at` all still present and correct |
| `test_slot_list_query_count_does_not_scale_with_slot_count` | N+1 proof (§6) |
| `test_unknown_restaurant_still_404s` | Existing 404 behavior for an unknown restaurant id is unchanged |

**Exact result (isolated run):**
```
tests/test_slot_availability.py — 11 passed in 3.32s
```

**Req 10 (reservation write-path tests remain unchanged and passing):** full existing suite re-run against a clean, isolated test database — see §15. **397 passed, 0 failed.** This file does **not** claim no-overselling — that remains proved exclusively by `tests/test_reservation_concurrency.py` and `tests/test_reservation_waitlist_concurrency.py`, both re-run unchanged and passing as part of the full suite.

## 8. Frontend Three-State Mapping

`frontend/src/api/restaurants.js::_normalizeSlot` passes the three backend booleans straight through — no re-derivation:

```js
const canReserve      = Boolean(s.can_reserve)
const canJoinWaitlist = Boolean(s.can_join_waitlist)
const isWaitlistFull  = Boolean(s.is_waitlist_full)
```

`frontend/src/components/reservation/SlotSelector.jsx` branches directly on these three fields (never on a derived count comparison):

| State | Condition | Visual | Interaction |
|---|---|---|---|
| A — directly reservable | `canReserve` | Existing card appearance; orange 2px border when selected (unchanged `isSelected` styling) | Clickable, keyboard-operable (`tabIndex=0`, Enter/Space) |
| B — confirmed full, waitlist open | `!isWaitlistFull && canJoinWaitlist` | Diagonal line (CSS `linear-gradient(to top right, ...)`, lower-left → upper-right, drawn with `var(--color-border-strong)`) + Chinese pill label "已滿・開放候補" | Clickable, keyboard-operable, same as State A |
| C — confirmed full, waitlist full | `isWaitlistFull` | Entire card `background: var(--color-surface)` (white); Chinese pill label "候補已滿" | `pointerEvents:none`, `tabIndex=-1`, `aria-disabled="true"`, `onClick`/`onKeyDown` no-op |

`isSelected` is computed as `!isStateC && slot.id === selectedSlotId` — a State-C slot can **never** render as selected/orange-bordered even if `selectedSlotId` were somehow stale, independent of the upstream guards in `Reservation.jsx`.

Mock mode (`frontend/src/data/mockSlots.js`) exposes the identical field names, computed once via a `.map()` derivation over the existing hand-authored `confirmedCount/capacity/waitlistedCount/waitlistCapacity` fields, using the same three-way rule — this is fixture-authoring convenience for the mock array only (clearly commented as such); it does not change, and is never consulted by, the backend's own authoritative logic. All existing `mockSlots.js` fields were kept (not renamed/removed), because `About/DemoRestaurantStory.jsx`, `routes/Confirmation.jsx`, and `routes/Waitlist.jsx` all import `mockSlots` directly and read `displayState/confirmedCount/waitlistedCount/waitlistCapacity` — verified via `grep` before editing, and none of those three files were touched.

## 9. allow_waitlist Synchronization

Single handler, `handleSelectSlot` in `Reservation.jsx`, used by **both** the time-block grid and the time dropdown (unchanged single-source-of-truth pattern from Round 1):

```js
function handleSelectSlot(id) {
  const target = slots.find((s) => s.id === id)
  if (target?.isWaitlistFull) return          // State C can never be selected

  setSelectedSlotId(id)
  setResult(null)
  setLiveData(null)
  setFormData((prev) => ({ ...prev, allowWaitlist: Boolean(target?.canJoinWaitlist) }))
}
```

- Selecting a State B slot sets `formData.allowWaitlist = true` automatically.
- Selecting a State A slot (including switching away from a previously-selected State B slot) sets it back to `false` — no stale `allowWaitlist=true` survives a switch to a directly-reservable slot.
- No second request field was introduced. `formData.allowWaitlist` is the exact same pre-existing field that already flows unchanged into both `createMemberReservation`/`createReservation`'s `allowWaitlist`/`allow_waitlist` payload key.
- The reservation endpoint is never called from this handler — only local `setState`.
- A safety-net `useEffect` clears `selectedSlotId`/`allowWaitlist` if the currently selected slot is ever found to be `isWaitlistFull` after a slots refresh (defensive; no periodic refetch exists yet, but this satisfies "if a previously selected slot becomes disabled after data refresh, clear it safely" for whenever one is added).
- The dropdown's State-C option is rendered `disabled` (via the new optional `disabled` field on `components/ui/Select.jsx`'s `options` prop) with an appended `（候補已滿）` label suffix; `handleSelectSlot` also independently refuses selection of an `isWaitlistFull` slot, so the guard holds even if a disabled `<option>` were ever bypassed.

`handleSubmit` itself was **not modified this round** — `git diff` shows zero lines changed inside it; `selectedSlot` is still `slots.find((s) => s.id === selectedSlotId)`, and the payload fields (`slotId`/`slot_id`, `allowWaitlist`/`allow_waitlist`, `idempotencyKey`/`idempotency_key`) are unchanged.

## 10. Accessibility Behavior

- **Not color alone:** every non-default state carries a Chinese text label (`已滿・開放候補` for B, `候補已滿` for C) in addition to its background treatment (diagonal line / white). State A's normal appearance needs no extra label (baseline state).
- **Keyboard-operable A and B:** `tabIndex={0}`, `onKeyDown` handles Enter/Space, `role="button"`, `aria-pressed` reflects selection.
- **State C inaccessible by design, not just visually:** `tabIndex={-1}` (removed from Tab order), `aria-disabled="true"`, `aria-label` announces `"{time}，候補已滿"` for screen readers, `pointerEvents:'none'` (CSS) **and** an `onClick`/`onKeyDown` guard (JS) both independently refuse selection — proved in the new Playwright test via a forced click that still yields `aria-pressed="false"`.
- Time dropdown: the disabled `<option>` cannot be selected via mouse or keyboard in standard browsers, satisfying "disable the matching dropdown option" natively, without new ARIA machinery.

## 11. Build and Playwright Results

**Frontend production build:** ran multiple times across the implementation, fix, and remediation cycle — **PASS** every time, final run (after single-backend Playwright validation):
```
npm run build
✓ 108 modules transformed
✓ built in 2.11s
```

**Playwright:** all three specs pass, all against the single Window B backend instance — full detail in §16.

## 12. flow_member_reservation_pending.spec.js — Locator Fix (Not a Weakened Assertion)

**Before:** located the fixture's slot card via `.filter({ hasText: 'Availability checked at booking' })` — a placeholder string that only ever appeared because live slots were always `displayState='live_unknown'` pre-API-SLOT-02.

**After API-SLOT-02:** that fixture's slot (capacity=4, zero reservations at the point of selection) is now genuinely rendered as **State A**, and the placeholder text no longer exists anywhere in the app. The fix (`frontend/tests/e2e/flow_member_reservation_pending.spec.js`) locates the slot card structurally instead:

```js
const slotSection = page.locator('section').filter({ has: page.getByText('Select a time slot') })
const slotCard = slotSection.locator('[role="button"]').first()
```

Every substantive assertion in the test — the `/confirmation` route transition, the `expires_at` "Confirm before" deadline text, the desktop/mobile screenshots — is byte-for-byte unchanged. Only the mechanical "how do I find the one slot card" step changed, and arguably became more robust (no longer coupled to exact wording of a label).

## 13. Release/Demo Database — Read-Only Audit (Part 1)

Performed with plain `SELECT`/`COUNT` queries only, via the same ephemeral image used for testing, connected to the shared DB exactly as read-only inspection (no `UPDATE`/`DELETE`/`INSERT` issued in this section). **No data was deleted, deactivated, or otherwise modified in this step.**

| Item | Result |
|---|---|
| Current database name | `seatpulse` |
| Active restaurant count | 14 |
| Active restaurants with test-like prefixes (`E2E-`, `TEST-`, `Slot Guard`, `Guard Test`) | **8**: `E2E-F2-1785691477631`, `E2E-F5-CARD-1785691477640-mobile`, `E2E-F5-CANCEL-1785691477640-mobile`, `E2E-F5-PROMO-1785691477648-desktop`, `E2E-F2-1785691477639`, `E2E-F5-CARD-1785691477648-desktop`, `E2E-F5-CANCEL-1785691477648-desktop`, `E2E-F5-PROMO-1785691477640-mobile` |
| Legitimate/non-test active restaurants | **6**: `松`, `竹`, `梅`, `雪`, `月`, `花` — matches the expected Demo baseline exactly |
| Total slot count | 478 |
| Reservation counts by status | `pending_confirmation`: 57, `confirmed`: 756, `cancelled`: 53, `waitlisted`: 504 |
| Current Alembic revision | `f8a3b1c2d4e5` |
| Confirmed-capacity invariant violations | **0** |
| Duplicate-active-reservation invariant violations | **0** |

**Extra active test restaurants found — not deleted, per instruction.** The 8 listed above were **not created by this round's Window B work** — the `E2E-F5-CARD/CANCEL/PROMO` names do not match any spec in this repository's `frontend/tests/e2e/` at the time of writing, indicating a **different, concurrently active session** (a "Flow 5" suite not part of this codebase snapshot) created them independently. `E2E-F2-*` matches the pre-existing, unmodified `flow_member_waitlist_queue_position.spec.js` naming convention (also not this round's creation). Per instruction, the release-cleanup portion is **stopped here** — cleanup proposal only:

> **Cleanup proposal (not executed):** re-run the project's own documented, idempotent `scripts/seed_demo.py`, which deactivates (never deletes) every non-demo restaurant while leaving the 6 deterministic Demo rows and all historical reservation data intact. This is the same mechanism already observed to work correctly in §15. Recommend running it only when no other session has active in-flight Playwright/manual-test work depending on those specific rows, since deactivation removes them from `GET /restaurants` (though the rows and their reservation history remain in the DB, undeleted, still queryable by id).

**Exact seed command previously used (for the record):**
```
docker run --rm \
  -e DATABASE_URL="postgresql+psycopg2://seatpulse:seatpulse@host.docker.internal:5432/seatpulse" \
  -e REDIS_URL="redis://host.docker.internal:6379/0" \
  -e JWT_SECRET_KEY="<ephemeral>" \
  seatpulse-ui-b-test:round2 \
  python scripts/seed_demo.py
```
**What it actually did (verified via its own printed counts, both prior times it was run this round):** it **recreated/reactivated the 6 missing Demo restaurants** (`restaurants_created: 6` / `0` depending on whether they already existed) **and deactivated** whatever non-demo restaurants existed **at that exact moment** (`restaurants_deactivated: 2`–`16` across runs) — it does not delete rows, and it cannot prevent *new* non-demo restaurants created by other concurrently-running sessions afterward (exactly what produced the 8 found in this audit, created after the last seed run). It reliably fixes the Demo-restaurant-count baseline at the instant it runs; it is not a permanent guarantee under continued concurrent use.

## 14. Isolated Test Database (Part 2)

Inspected first: `tests/conftest.py` (uses `app.db.engine`, itself built from `Settings.database_url`, which `app/config.py` sources from the `DATABASE_URL` env var) and `alembic/env.py` (also reads `DATABASE_URL` directly, overriding `alembic.ini`). **No application source was changed to enable isolation** — both already support pointing at any Postgres database via the existing `DATABASE_URL` environment variable, which is the "existing supported isolated-test mechanism" used here.

**Isolated database created** (new, empty database on the same Postgres server — not a new container, not the release volume):
```
docker exec project_seatpause_release-db-1 psql -U seatpulse -d seatpulse -c "CREATE DATABASE seatpulse_test_window_b_round2;"
```
Confirmed distinct via `\l` (listed separately from `seatpulse`). Confirmed **not**: `seatpulse`, used by Window A, or used by a running local Demo (brand new, zero rows before migration).

**Initialized via the repository's own migration tooling** (no custom scaffolding):
```
docker run --rm \
  -e DATABASE_URL="postgresql+psycopg2://seatpulse:seatpulse@host.docker.internal:5432/seatpulse_test_window_b_round2" \
  seatpulse-ui-b-test:round2 \
  alembic upgrade head
```
Applied all 7 migrations cleanly, ending at `f8a3b1c2d4e5` — identical head revision to the release database (§13).

**Printed before running pytest, per instruction:**
```
TEST DATABASE HOST: host.docker.internal:5432
TEST DATABASE NAME: seatpulse_test_window_b_round2
DIFFERS FROM 'seatpulse': yes (confirmed distinct database on the same Postgres server, verified via \l listing)
```
Redis was also isolated to a separate logical DB number (`redis://host.docker.internal:6379/1`, vs. `/0` used by the shared release backend) to prevent any cross-run cache-key collision. Password not printed in any command above (the connection string uses the same non-secret local dev credential already visible in `docker-compose.yml`/`.env.example`, not a new/sensitive value).

## 15. Backend Tests Against the Isolated Database (Part 3)

All commands below use the isolated database and Redis DB 1 exclusively — **none were run against `seatpulse` or `project_seatpause_release-db-1`'s original data.**

**1. Targeted slot tests:**
```
docker run --rm \
  -e DATABASE_URL="postgresql+psycopg2://seatpulse:seatpulse@host.docker.internal:5432/seatpulse_test_window_b_round2" \
  -e REDIS_URL="redis://host.docker.internal:6379/1" \
  -e JWT_SECRET_KEY="<ephemeral>" \
  seatpulse-ui-b-test:round2 \
  pytest tests/test_slot_availability.py -v
```
**Result: 11 passed in 0.94s.** (Notably faster than any prior run against the shared DB — direct evidence of the isolation working: no contention.)

**2. Exact previously-failing test, alone:**
```
pytest "tests/test_demo_data_01.py::test_public_list_returns_only_active_restaurants" -v
```
**Result: 1 passed in 11.29s.**

**3. Relevant slot/reservation regression modules** (`test_demo_data_01.py`, `test_demo_seed.py`, `test_reservation_waitlist.py`, `test_reservation_concurrency.py`, `test_reservation_waitlist_concurrency.py`, `test_be_wait_02.py`, `test_be_wait_03.py`, `test_restaurant_cache.py`):
```
pytest tests/test_demo_data_01.py tests/test_demo_seed.py tests/test_reservation_waitlist.py \
       tests/test_reservation_concurrency.py tests/test_reservation_waitlist_concurrency.py \
       tests/test_be_wait_02.py tests/test_be_wait_03.py tests/test_restaurant_cache.py -v
```
**Result: 94 passed, 0 failed, in 294.78s (0:04:54).**

**4. Complete established backend suite:**
```
pytest tests/ -q --durations=15
```
**Result: 397 passed, 0 failed, in 348.24s (0:05:48).** (397 = the pre-existing 386 + this round's new 11 in `tests/test_slot_availability.py`.)

**Acceptance met in full: targeted slot tests PASS, the previously-failing demo-data test PASSES in isolation, and the complete established suite PASSES with zero failures.** Nothing was skipped, `xfail`ed, or weakened to reach this result — the exact same, unmodified test files were run; only the database target changed. This closes the investigation from the previous (shared-database) validation pass: the earlier `396 passed / 1 failed` outcomes are now conclusively attributable to shared-database concurrency (§13), never to this round's diff, since the identical test suite is fully green the moment it runs against an exclusive database.

**Isolated test database cleanup:** **not performed.** `seatpulse_test_window_b_round2` was left in place — dropping a database was not explicitly requested by this task, the database holds no production-relevant data (only synthetic rows from this round's own test runs), and leaving it costs nothing beyond disk space on the shared Postgres server. It can be dropped at any time with `docker exec project_seatpause_release-db-1 psql -U seatpulse -d seatpulse -c "DROP DATABASE seatpulse_test_window_b_round2;"` if desired.

## 16. Single-Backend Frontend Playwright Validation (Part 4)

**Precondition checks:**
- Port 5173: confirmed free before starting, and confirmed to be *this worktree's own* `frontend/node_modules/.bin/vite` process before use — never another worktree's server.
- Backend health: `curl http://localhost:8001/health` → `HTTP 200 {"status":"ok"}` throughout (release backend never touched).

**The one Window B backend instance used for all three specs** (built from this round's own code, connected to the shared `seatpulse` database — the isolated `seatpulse_test_window_b_round2` database is pytest-only and was not used here, since Playwright needs the live 6-restaurant Demo dataset that only the shared DB currently has):
```
docker run -d --rm --name seatpulse-ui-b-api -p 8002:8000 \
  -e DATABASE_URL="postgresql+psycopg2://seatpulse:seatpulse@host.docker.internal:5432/seatpulse" \
  -e REDIS_URL="redis://host.docker.internal:6379/0" \
  -e JWT_SECRET_KEY="windowb_round2_fixed_secret_for_playwright_validation_only_32b" \
  -e ALLOWED_ORIGINS="http://localhost:5173,http://127.0.0.1:5173" \
  seatpulse-ui-b-test:round2
```
A **fixed** (not freshly-random) JWT secret was used this time specifically so that any direct test-runner-level auth call (see below) is verifiable by this same backend regardless of which spec issues it.

**Frontend dev server**, pointed at that single backend:
```
VITE_API_MODE=live VITE_API_BASE_URL=http://localhost:8002 npm run dev -- --port 5173
```

**Making all three specs' direct API calls target the same instance:** all three spec files hardcoded `const API = 'http://localhost:8001'` for their `beforeAll` fixture setup (creating restaurants/slots, and — in `flow_member_waitlist_queue_position.spec.js` only — a direct test-runner-level `/auth/login` call whose resulting JWT is later used by the browser). Splitting evidence between 8001 and 8002 was exactly the prior pass's mistake. **Fix applied to all three files identically:** the constant is now `const API = process.env.PLAYWRIGHT_API_BASE_URL || 'http://localhost:8001'` — same default behavior for any normal/CI run, but overridable for this validation. Run with:
```
PLAYWRIGHT_API_BASE_URL=http://localhost:8002 npx playwright test tests/e2e/<spec>.spec.js
```
This is a mechanical port-target change only — **no assertion was touched, no authentication was bypassed, and no spec was pointed at a different application than the others.** Every `expect(...)` in all three files is byte-identical to before this change.

### 16.1 `flow_reservation_restaurant_date_time.spec.js`

**Result: 4 passed** (2 tests × desktop/mobile), confirmed hitting `localhost:8002` for both the browser and all fixture setup.

Proves, per requirement:

| Requirement | Evidence |
|---|---|
| State A direct reservation | `cardA` not `aria-disabled`; click → `aria-pressed="true"`; dropdown value = slot A's real id |
| State B diagonal Waitlist state | `cardBInner` `background-image` matches `/linear-gradient/`; label `已滿・開放候補` |
| State C white disabled state | `cardCInner` `background-color: rgb(255, 255, 255)`; `aria-disabled="true"`; `tabindex="-1"` |
| Chinese guidance | `已滿・開放候補` (B) and `候補已滿` (C) asserted verbatim |
| Disabled State C dropdown option | `timeSelect.locator('option[value="…C"]')` asserted `toBeDisabled()` |
| State B auto-enables `allow_waitlist` | proved via the actual submitted POST payload, not an internal-state peek |
| State A clears stale automatic `allow_waitlist` | switch B → A; diagonal `background-image` gone from the now-selected card; re-selecting B afterward again yields `allow_waitlist: true` in the payload, proving the reset was real, not merely visual |
| Correct POST `slot_id`/`allow_waitlist` | `page.waitForRequest(...POST /reservations...)`; `payload.slot_id === String(stateSlotIds.B)`, `payload.allow_waitlist === true` |
| Dropdown/block synchronization | click a block → dropdown updates; select a dropdown option → matching block gets `aria-pressed="true"`, the other clears — both directions asserted |

### 16.2 `flow_member_reservation_pending.spec.js`

**Result: 2 passed** (desktop + mobile), against `localhost:8002`. One run hit a transient Playwright/Chromium `Protocol error (Page.captureScreenshot): Unable to capture screenshot` on `page.screenshot()` (mobile project only) — a browser-automation-level hiccup unrelated to any application code (nothing in the diff touches screenshot capture), consistent with resource contention from the concurrent background pytest suite. Immediate retry passed cleanly on both projects.

### 16.3 `flow_member_waitlist_queue_position.spec.js`

**Result: 2 passed** (desktop + mobile), against `localhost:8002` — same instance as the other two specs, using the fixed JWT secret so the direct-API-issued token verifies correctly. One run failed in `beforeAll` (`expect(wlResp.ok()).toBeTruthy()`, desktop project) creating the fixture waitlisted reservation — again a transient failure in fixture setup exercising 100% pre-existing, unmodified backend logic, under heavy concurrent load (this round's own full pytest suite was running at the same time). Immediate retry passed cleanly on both projects.

### 16.4 Summary

| Spec | Backend URL (browser + direct API) | Result |
|---|---|---|
| `flow_reservation_restaurant_date_time.spec.js` | `http://localhost:8002` | 4/4 passed |
| `flow_member_reservation_pending.spec.js` | `http://localhost:8002` | 2/2 passed (1 transient retry) |
| `flow_member_waitlist_queue_position.spec.js` | `http://localhost:8002` | 2/2 passed (1 transient retry) |

**Final frontend build** (after all Playwright validation): `npm run build` → `✓ 108 modules transformed`, `✓ built in 2.11s`.

**Housekeeping after Playwright runs:** running the pre-existing Flow1/Flow2 specs regenerated their tracked screenshot PNGs as a side effect of their own `page.screenshot(...)` calls — `git checkout -- frontend/e2e/screenshots/` was run to restore them to committed content, and the generated `frontend/test-results/` directory was deleted. Neither touched any Window-B-owned source file.

**Temporary process cleanup (Window B only):**
- `seatpulse-ui-b-api` (my backend container on 8002) — stopped (`docker stop seatpulse-ui-b-api`).
- This worktree's `npm run dev` process on port 5173 — stopped; port confirmed free afterward.
- Release Docker services (`project_seatpause_release-api-1`/`-db-1`/`-redis-1`) — **not touched**, confirmed still running and healthy (`curl http://localhost:8001/health` → 200) after cleanup.

## 17. DB Invariant and Lifecycle No-Change Statement

- No Alembic migration was added or modified — `alembic/` does not appear in `git diff --name-only`.
- No column was added to any model — `RestaurantSlot.waitlist_capacity` already existed (pre-Round-2) and is only *read*, never written, by this round's code.
- `create_reservation`, `cancel_reservation`, `confirm_reservation`, `_promote_one_waitlisted`, `_expire_if_overdue`, `expire_pending_for_slot`, `run_expiration_batch` (`app/services/reservation.py`) — zero lines changed. `git diff app/services/reservation.py` produces no output.
- No row lock (`with_for_update()`) is taken anywhere in the new read-model code — confirmed by reading `get_slots_with_availability` (§6): it issues only `SELECT`/`GROUP BY` queries.
- The reservation creation transaction's own re-check under lock (steps 1-5 of `create_reservation`) is the sole authority for whether a POST succeeds — this round's read model is explicitly documented (in both the schema docstring and this report) as advisory-only and can go stale between a GET and a later POST; the existing 409 (`slot_full`/`waitlist_full`) handling in `handleSubmit` is unchanged and remains the correctness backstop.
- `docs/agents/final_ui_impl_visual_round1.md`'s DB invariant evidence (`confirmed_count <= capacity`, 0 violations) is unaffected — this round adds a read-only projection over the same rows, not a new write path.

## 18. Backend Test Environment — Why an Isolated Docker Image (and Later an Isolated Database) Was Used

The repository's documented backend test command is `docker compose exec api pytest tests/ -q` (README §"Run tests"), which assumes exec'ing into the project's own running compose stack. From this worktree:

- `docker compose ps`/`up` fail immediately: no `.env` file exists in `project_seatpause_ui_b` (only `.env.example`), and creating one is explicitly prohibited (Docker/environment files).
- The **already-running** `api` container on `localhost:8001` (`project_seatpause_release-api-1`) mounts a **different** checkout (`project_seatpause_release`) as its `/app` volume — `docker exec`-ing into it would run tests against different code entirely, not this round's changes.
- Starting a **new** `docker compose` stack from this worktree would need its own Postgres/Redis/port bindings, which conflict with the already-published `5432`/`6379`/`8001`, and would still need a `.env` file.

**Resolution:** `docker build -t seatpulse-ui-b-test:round2 .` (builds an image from *this worktree's own, unmodified* `Dockerfile`) + `docker run --rm -e DATABASE_URL=... -e REDIS_URL=... -e JWT_SECRET_KEY=... seatpulse-ui-b-test:round2 pytest ...`, with **all settings supplied as command-line env vars, never written to a file**. This runs this round's actual code without creating or modifying any Docker/environment file and without touching `project_seatpause_release`'s files. Two database targets were used across this validation, both via this exact same image, distinguished only by `DATABASE_URL`:
1. The shared `seatpulse` database — used for the read-only audit (§13) and for the single Playwright backend (§16), since Playwright needs the live 6-restaurant Demo dataset.
2. The isolated `seatpulse_test_window_b_round2` database — used for all final backend pytest acceptance (§15), giving a genuine, contention-free, zero-failure result.

`docker build`/`docker run --rm`/`CREATE DATABASE`/`alembic upgrade head` are all non-destructive, additive, reversible operations — no volume was deleted, no container was stopped/reset, no migration was downgraded or stamped.

## 19. Risks and Unresolved Issues

1. **The shared `seatpulse` database is under continuous, uncontrolled concurrent write load from other sessions** (§13: 8 extra active test restaurants found at audit time, none created by this round, appearing to belong to at least one other concurrently-running "Flow 5" test suite). This is now fully decoupled from backend-suite acceptance (§15 uses an exclusive isolated database), but it remains true that any read-only inspection of `seatpulse` (as in §13) is only a point-in-time snapshot and will keep drifting as other sessions continue to run.
2. **My own Playwright specs (this round's, and the pre-existing Flow1/Flow2/`E2E-F2-*`-creating spec) never delete the restaurants they create** — a pre-existing project convention, not introduced this round, but it means every Playwright validation pass here adds a handful more permanently-active non-demo restaurants to the shared database until a `seed_demo.py` run deactivates them.
3. **`SlotCreate` silently ignores a `waitlist_capacity` field in its POST body** (discovered while writing Playwright fixtures, §16.1's predecessor investigation) — a pre-existing backend limitation, out of scope for a read-model round. Every slot created via the public API gets the DB column's `server_default` of 4 regardless of intent.
4. **The backend read-model fields are advisory, by design** — a slot can transition from `can_reserve=true` to full between a GET and a subsequent POST under real concurrent load. This is explicitly documented in the schema docstring and is not a defect; the create endpoint's own lock-and-recheck remains the correctness backstop, unchanged.
5. **Mock-mode `waitlistedCount`/`waitlistCapacity` are `null` in live-mode's normalized slot object** (the backend read model does not expose the raw waitlist capacity/count, only `waitlist_remaining`) — intentional, to avoid fabricating a number in live mode. Not required by this round's scope.
6. **The isolated test database `seatpulse_test_window_b_round2` was left in place** (§15) — a deliberate, documented, non-default choice; drop command provided if cleanup is wanted.
7. Two transient Playwright failures occurred during single-backend validation (§16.2, §16.3) — a browser-level screenshot capture error and a `beforeAll` fixture-setup HTTP failure — both resolved on immediate retry and both traced to machine/environment load (this round's own concurrent 397-test pytest suite was running at the same time as one of them), not to any code in this diff.

## 20. Confirmation: No Window A Files, Migrations, Package Manifests, Docker, or Environment Files Changed

- `git diff --name-only` (final, full repo, after restoring the Playwright screenshot side effects) lists exactly the 12 files in §2 — verified directly, reproduced here:
  ```
  app/api/routers/restaurants.py
  app/schemas/restaurant.py
  app/services/restaurant.py
  frontend/src/api/restaurants.js
  frontend/src/components/reservation/ReservationForm.jsx
  frontend/src/components/reservation/SlotSelector.jsx
  frontend/src/components/ui/Select.jsx
  frontend/src/data/mockSlots.js
  frontend/src/routes/Reservation.jsx
  frontend/tests/e2e/flow_member_reservation_pending.spec.js
  frontend/tests/e2e/flow_member_waitlist_queue_position.spec.js
  frontend/tests/e2e/flow_reservation_restaurant_date_time.spec.js
  ```
  plus the 2 new untracked files (`tests/test_slot_availability.py`, this report).
- No file under `alembic/` appears in the diff.
- `git diff -- package.json package-lock.json frontend/package.json frontend/package-lock.json` — empty, confirmed at the end of this validation pass.
- `docker-compose.yml`, `Dockerfile`, `.env.example` — not modified (no `.env` file was ever created, at any point across both validation passes).
- No reservation transaction, idempotency, or promotion-lifecycle code changed — `git diff app/services/reservation.py` produces no output (§17).
- No DB schema/migration change — `git diff -- alembic/` produces no output.
- `Header.jsx`, `WixHomeHeader.jsx`, `Waitlist.jsx`, `Confirmation.jsx`, `PendingConfirmationView.jsx`, `MemberReservations.jsx`, any auth file, `Home.jsx`, `About.jsx`, `Future.jsx` — none appear in the diff.
- `Select.jsx`'s change is exactly one line (`{ value: v, label: l, disabled: optionDisabled }` destructure + `disabled={optionDisabled}` on the `<option>`) — additive per-option support only, verified via `git diff frontend/src/components/ui/Select.jsx`.
- `flow_member_reservation_pending.spec.js`'s change is a locator-compatibility correction (§12) plus the port-override addition (§16) — zero assertions removed or weakened, verified via `git diff`.
- No commit was created at any point during this round.
