# SeatPulse TODO

## Day 1：專案定義與 Jira 建立

- [x] 建立 Jira Epic：Reservation Correctness MVP
- [x] 建立 MVP child issues
- [x] 刪除或棄用重複 issue：SPS-5
- [x] 完成 SPS-2：定義 reservation data invariants
- [x] 建立 docs/reservation-correctness.md
- [x] 建立 SPEC.md
- [x] 建立 TODO.md
- [x] 建立 .claude/CLAUDE.md
- [x] 補上 Day 1 commit hash
- [x] 在 Jira comment 補 evidence

## Day 2：Repo、Docker、FastAPI、Postgres scaffold

- [ ] 建立 FastAPI project scaffold
- [ ] 建立 Dockerfile
- [ ] 建立 docker-compose.yml
- [ ] 加入 PostgreSQL service
- [ ] 加入 Redis service
- [ ] 建立 .env.example
- [ ] 確認 app 可啟動
- [ ] 確認 DB 可連線

## 主線 Jira Issues

- SPS-2：定義 reservation data invariants
- SPS-3：設計 reservation schema MVP
- SPS-4：建立 reservation create API skeleton
- SPS-6：Implement reservation transaction anti-oversell logic
- SPS-7：加入 reservation concurrency correctness test
- SPS-8：實作 reservation cancellation MVP
- SPS-9：實作 basic waitlist promotion flow
- SPS-10：建立 JMeter reservation load test evidence