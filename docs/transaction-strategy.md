# Reservation Transaction Strategy

## Goal

避免 concurrent reservation requests 造成 overselling。

## Minimum Correctness Case

- one slot
- capacity = 1
- two concurrent reservation requests
- at most one confirmed reservation

## Strategy

MVP 使用 `SELECT ... FOR UPDATE` 鎖定 `restaurant_slots` row。

## Transaction Flow

1. begin transaction
2. select restaurant slot by slot_id for update
3. check duplicate active reservation
4. count pending_confirmation + confirmed reservations (occupied count)
5. if occupied count < restaurant_slots.capacity, insert pending_confirmation reservation
6. if occupied count >= restaurant_slots.capacity, return slot_full
7. commit

## Model B Capacity Semantics

- `pending_confirmation` is a temporary seat hold — it occupies capacity immediately on creation, before the customer confirms.
- `confirmed` is a fully confirmed seat — it also occupies capacity.
- Confirmation transitions one occupied status into another (`pending_confirmation → confirmed`); it does not consume an additional seat.
- `waitlisted` does not count toward occupied capacity — a waitlisted customer holds a queue position, not a seat.
- `cancelled` does not count toward occupied capacity.
- The slot-row `SELECT ... FOR UPDATE` lock serializes all capacity reads and writes within each transaction.

## Evidence Required

- sequential integration test
- DB invariant query
- concurrency correctness test in SPS-7