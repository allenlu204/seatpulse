Claude Code 修改了哪些檔案
你親自審查了哪些核心點
transaction strategy 由你主導
Claude Code 只協助 scaffold / 語法

底稿
___________________________________
# AI Review Notes

This project uses AI-assisted development, but the core backend correctness decisions were reviewed and controlled manually.

## Human-led decisions

- Reservation schema design
- Slot-level capacity model
- Capacity invariant
- DB invariant query
- Transaction strategy
- Use of `SELECT ... FOR UPDATE`
- Concurrency correctness definition
- API behavior contract
- Idempotency behavior rules

## AI-assisted areas

- FastAPI router skeleton
- Pydantic schema boilerplate
- SQLAlchemy service draft
- pytest skeleton
- documentation formatting

## Core correctness ownership

The following parts were manually reviewed because they are central to the backend portfolio value:

- anti-oversell transaction flow
- duplicate active reservation behavior
- cancellation capacity release
- idempotency replay behavior
- concurrency correctness test