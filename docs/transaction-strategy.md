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
4. count confirmed reservations
5. if confirmed count < capacity, insert confirmed reservation
6. if confirmed count >= capacity, return slot_full
7. commit

## Evidence Required

- sequential integration test
- DB invariant query
- concurrency correctness test in SPS-7