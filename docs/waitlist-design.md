# Waitlist Design

## Goal ****

Support waitlisted reservations when a slot is full, without breaking the existing reservation correctness flow.
__________________________________


## Proposed API Change

Current `POST /reservations` keeps the default behavior:

- capacity available → confirmed
- capacity full → 409 slot_full

Future waitlist support may add:

```json
{
  "slot_id": "uuid",
  "customer_id": "uuid",
  "idempotency_key": "optional string",
  "allow_waitlist": true
}
```
## Future Behavior
capacity available → confirmed
capacity full + allow_waitlist = false → 409 slot_full
capacity full + allow_waitlist = true → waitlisted
Waitlist Ordering

## MVP waitlist promotion should use deterministic FIFO ordering:

created_at ASC, id ASC
Out of Scope
priority hash
request-time ranking
payment priority
notification worker
JMeter load test

## Out of Scope  ****
priority hash
request-time ranking
payment priority
notification worker
JMeter load test