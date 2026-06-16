# Claude Code 使用規範

## 專案目標

SeatPulse 是一個後端作品集專案，核心目標是展示 reservation correctness、concurrency control 與 anti-overselling transaction design。

## 基本規則

- 不要主動實作 reservation core transaction logic，除非我明確要求。
- 不要自行改動 DB schema，除非符合文件中的 schema decision。
- 不要加入漂亮前端、dashboard 或非 MVP 功能。
- 不要把 task management API 整合進 SeatPulse runtime。
- 產生的 code 必須保持小範圍、可審查、可解釋。
- 若只是 scaffold，請留下 TODO，不要猜測核心商業邏輯。

## Claude Code 可以協助

- FastAPI project scaffold
- Dockerfile
- docker-compose.yml
- router skeleton
- Pydantic schema skeleton
- pytest skeleton
- README 格式整理
- migration 草稿

## 我必須主導

- reservation transaction strategy
- DB invariant design
- schema decision
- idempotency strategy
- waitlist promotion rule
- concurrency correctness assertion

## Reservation Core 禁區

以下項目不得由 Claude Code 自行決定：

- 是否使用 SELECT ... FOR UPDATE
- confirmed count 如何計算
- 滿位時要回傳錯誤或進入 waitlisted
- waitlist promotion 順序
- concurrency test 的最終 assertion