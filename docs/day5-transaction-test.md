# Day 5 Transaction Test

## Scenario

- one restaurant
- one slot
- capacity = 1
- first reservation succeeds
- second reservation returns 409 slot_full
- DB confirmed count remains 1
- DB invariant query returns 0 rows

## Limitation

This is a sequential anti-oversell test.
Concurrent correctness test will be implemented in SPS-7.