# Concurrency Correctness Test Plan

## Goal

驗證 reservation create flow 在 concurrent requests 下不會 oversell。

## Minimum Correctness Case

- one restaurant
- one slot
- capacity = 1
- 2 to 10 concurrent reservation requests
- at most one confirmed reservation

## Expected Result

- confirmed reservation count <= slot capacity
- DB invariant query returns 0 rows
- only one request should return confirmed when capacity = 1
- other requests should return 409 slot_full or reasonable conflict response

## Why This Matters

SPS-6 使用 SELECT ... FOR UPDATE 鎖定 restaurant_slots row。SPS-7 要驗證這個 transaction strategy 在 concurrent requests 下真的能保護 confirmed reservation count <= slot capacity。

## Test Approach

1. create restaurant
2. create slot with capacity = 1
3. generate multiple customer_id values
4. send POST /reservations concurrently
5. collect response status codes
6. query reservations table
7. run DB invariant query

## Out of Scope

- JMeter load test
- waitlist promotion
- idempotency replay behavior
- performance tuning