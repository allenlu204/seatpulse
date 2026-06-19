# SeatPulse Backend

SeatPulse 是一個後端作品集專案，核心目標是展示訂位系統在高併發情境下的資料一致性設計。

## 專案重點

本專案不以漂亮前端為主，而是聚焦在：

- reservation correctness
- concurrency control
- anti-overselling transaction design
- DB invariant check
- integration test
- concurrency correctness test
- JMeter load test evidence

## MVP 功能

- restaurant slot
- reservation create
- reservation cancel
- basic waitlist flow
- concurrency correctness test
- DB invariant check
- JMeter evidence

## Current Backend Correctness Features

SeatPulse currently implements the core reservation correctness flow:

- Restaurant and slot management
- Reservation create API
- Slot-level capacity model
- Transaction-safe anti-oversell logic
- `SELECT ... FOR UPDATE` on `restaurant_slots`
- Concurrency correctness test
- Reservation cancellation
- Idempotency handling for safe request retry

## Correctness Evidence

Reservation correctness tests are executed inside Docker:

```bash
docker compose exec api pytest -v
```
## Current test result:

8 passed

## Core tested scenarios:

concurrent reservation requests do not oversell
cancellation releases slot capacity
cancelled reservations do not count toward capacity
idempotency replay returns the existing reservation
idempotency key conflict returns 409