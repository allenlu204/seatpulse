# SeatPulse

SeatPulse 是一個能在高併發情境下正確完成訂位與候補任務的餐廳訂位系統，不僅止於 CRUD，而是透過 PostgreSQL transaction、資料庫鎖定、idempotency、concurrency test 與 DB invariant 防止 confirmed reservation 超過餐廳時段容量的防超賣設計實踐。除了核心訂位流程，SeatPulse 也包含 live waitlist、候補順位、候補遞補、限時 Confirmation、三狀態時段顯示、會員訂位紀錄，以及 Desktop／Mobile 瀏覽器流程驗證。具有會員及訪客雙重訪問渠道，帶給使用者及店家舒適便捷與高度合邏輯性的使用體驗。

---

# AI 協作開發流程

SeatPulse 採用 Human-in-the-Loop 的 AI 協作方式進行開發。AI 的角色是協助規劃、實作、測試草稿與程式碼審查；專案作者仍負責系統設計、核心交易邏輯、scope 決策、環境操作、測試驗證與最終交付判斷。

這套流程的目標不是讓 AI 自動完成整個專案，而是透過明確分工、隔離開發、全域規則與可重做證據，降低錯誤、重工與不必要的 token 消耗。

## 1. 雙 Agent 分工

AI workflow 採用兩個邏輯角色：

### Planner／Code Reviewer Agent 負責：

- 分析需求與既有程式碼
- 將需求拆成可執行步驟
- 確認 scope 與禁止修改範圍
- 找出可能影響的 regression area
- 建議測試策略
- 審查 Coder Agent 的 diff
- 檢查是否符合 Acceptance Criteria
- 檢查是否存在過度修改、重複邏輯或 unsupported claim

Planner／Reviewer 不直接主導核心實作，而是負責規格、風險與交付品質。

### Coder Agent 負責：

- 依照已核准的 SPEC 與執行計畫修改程式
- 僅修改允許範圍內的檔案
- 建立必要的 unit test、integration test 或 browser test
- 回報實際修改內容
- 提供測試結果與已知限制
- 在發現規格矛盾或核心邏輯風險時停止並回報

Coder Agent 不得自行擴大需求，也不得未經核准修改 reservation transaction、idempotency、concurrency control 或 database invariant。

## 2. Human-in-the-Loop

專案作者是 workflow 的最終控制者，實際負責：

- 核心架構與資料模型設計
- Reservation transaction 設計
- Idempotency ordering
- Concurrency 與防超賣策略
- Waitlist promotion 規則
- AI 協作 scope 規劃
- Planner 產出審核
- Coder diff review
- Shell command 與環境操作
- Database migration 與 seed 驗證
- pytest、Playwright 與 JMeter 執行
- Desktop／Mobile 視覺檢查
- Release integration 與部署決策
- Portfolio claim 的最終確認

AI 可以協助產生內容，但不能自行宣告 correctness 或 release readiness。

## 3. 使用 Git Worktree 進行平行開發

SeatPulse 使用 Git worktree 將不同任務放在獨立工作目錄與 branch 中執行。例如：

- 一個 worktree 處理 Waitlist 功能與視覺
- 一個 worktree 處理 Reservation availability 與 UI
- Release worktree 只負責整合與最終驗證

這種方式可以讓多個 AI session 平行工作，同時避免：

- 在同一工作目錄互相覆蓋檔案
- 不同任務的未提交變更混在一起
- 測試報告與 screenshots 被意外覆寫
- Coder Agent 修改到其他 Agent 負責的檔案
- 尚未驗證的程式直接進入 release branch

所有 worktree 都必須有明確 branch、起始 commit、檔案所有權與停止條件。

## 4. Constitution 與 Context

專案透過全域 Constitution 與 Project Context，定義所有 AI session 必須遵守的規則。

Constitution 用來規範：

- 核心 domain invariant
- 不可修改範圍
- AI 與 Human 的責任邊界
- Definition of Done
- 測試優先順序
- 禁止無限擴大 scope
- 禁止使用 sleep 或 request timing 解決 concurrency
- 禁止用 JMeter 取代 correctness test
- 禁止把規劃中的工具描述成已完成
- 發生 conflict 或測試失敗時的停止條件

Project Context 則提供：

- 目前 branch 與 release 狀態
- 已完成的功能
- 目前 architecture
- 關鍵檔案位置
- 已知限制
- 已驗證的 test evidence
- 下一個任務允許依賴的 commit

透過固定 context，Agent 不需要在每次任務中重新閱讀與描述整個專案，也能降低規格遺失、重複查詢與錯誤假設。

## 5. Reusable Skills（規劃中，v1 未包含）

對於會反覆執行的任務，可建立 reusable skill 或 instruction package，例如：

- SeatPulse task planning
- Reservation correctness review
- Waitlist lifecycle review
- Regression test selection
- Release preflight
- Evidence report generation
- README factuality audit
- Worktree startup and cleanup

此功能尚未包含在目前版本，屬於 future exploration。

## 6. Verification-First Delivery

每個 AI 協作任務除了實作功能，也必須保留 correctness 與 regression evidence。

驗證通常分為三層：

### Sanity Test

快速確認新功能的基本路徑可執行，例如：

- Route 可以載入
- API 回傳預期欄位
- 按鈕可以操作
- 頁面沒有立即 crash
- Database migration 可以執行

### Targeted Test

精準驗證本次修改，例如：

- Slot availability State A／B／C
- Idempotency replay
- Waitlist cancellation
- Confirmation expiry
- Login/Register error state

### Regression Test

確認主要功能沒有被新修改破壞，例如：

- Reservation transaction
- Confirmed-capacity invariant
- Waitlist promotion
- Authentication flow
- Header guest/member branching
- Desktop／Mobile responsive behavior

Task 只有在 Acceptance Criteria、targeted test、必要 regression test、diff review 與 evidence 都完成後，才可以進入 Done 或 release branch。

AI 產出的程式碼不是完成證據。完成證據來自可重做的 command、test result、database invariant、screenshots、review report 與 Git commit。

---

# 快速啟動

## 1. 安裝必要工具

啟動專案前，請先安裝：

- Git
- Docker Desktop
- Docker Compose
- Node.js
- npm

確認工具可以正常執行：

```bash
git --version
docker --version
docker compose version
node --version
npm --version
```

請先確認 Docker Desktop 已啟動。

---

## 2. 下載專案

```bash
git clone https://github.com/allenlu204/seatpulse.git
cd seatpulse
```

---

## 3. 建立 Backend 環境設定

在專案根目錄建立 `.env`。若 repository 已提供 `.env.example`：

### Windows PowerShell

```powershell
Copy-Item .env.example .env
```

### macOS／Linux

```bash
cp .env.example .env
```

`.env` 用來提供 Backend、PostgreSQL、Redis 與認證相關設定。請勿把包含正式密碼或 secret 的 `.env` commit 到 Git。

### 設定 JWT_SECRET_KEY

`.env.example` 的 `JWT_SECRET_KEY` 預設為佔位值（`REPLACE_WITH_A_STRONG_RANDOM_SECRET`）。FastAPI 啟動時會驗證此欄位，並拒絕使用佔位值——**必須在啟動 API 前將佔位值替換為實際產生的開發用 secret**，否則 API 容器無法正常啟動。

執行以下指令產生本地開發用 secret：

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

將輸出的字串填入 `.env` 的 `JWT_SECRET_KEY=` 後方，取代佔位值。請勿將 `.env` 或其中的 secret commit 到 Git。

建立後先驗證 Docker Compose 設定：

```bash
docker compose config
```

若此指令出現缺少環境變數的錯誤，請先依 `.env.example` 補齊設定，再繼續下一步。

---

## 4. 建置並啟動 Backend 服務

在專案根目錄執行：

```bash
docker compose up -d --build
```

確認服務狀態：

```bash
docker compose ps
```

主要服務包含：

| Service | 用途 |
|---------|------|
| `api` | FastAPI Backend |
| `db` | PostgreSQL |
| `redis` | Redis |

預設 Backend 對外位置：

```
http://localhost:8001
```

---

## 5. 執行 Database Migration

```bash
docker compose exec api alembic upgrade head
```

確認目前 migration revision：

```bash
docker compose exec api alembic current
```

確認 repository 只有一個 migration head：

```bash
docker compose exec api alembic heads
```

目前整合版本的 Alembic head 為：

```
f8a3b1c2d4e5
```

---

## 6. 建立 Demo Data

```bash
docker compose exec api python scripts/seed_demo.py
```

此指令會建立：

- Demo restaurants
- 未來日期的 restaurant slots
- Demo reservations（包含 confirmed 與 waitlisted 資料）

`seed_demo.py` 使用 rolling future window，因此產生的 slot 數量可能隨執行日期不同。Slot 數量不是永久固定 invariant。

可再次執行 seed，確認在相同時間窗口下不會重複建立資料：

```bash
docker compose exec api python scripts/seed_demo.py
```

第二次執行應顯示建立數量為 `0`。

---

## 7. 確認 Backend 正常

開啟：

```
http://localhost:8001/health
```

預期回應：

```json
{"status": "ok"}
```

FastAPI Swagger UI：

```
http://localhost:8001/docs
```

OpenAPI schema：

```
http://localhost:8001/openapi.json
```

---

## 8. 建立 Frontend 環境設定

進入 Frontend 目錄：

```bash
cd frontend
```

建立 `frontend/.env.local`，內容如下：

```env
VITE_API_MODE=live
VITE_API_BASE_URL=http://localhost:8001
```

`VITE_API_MODE=live` 代表 Frontend 使用真實 Backend API，而不是 mock data。

### Windows PowerShell 建立方式

```powershell
@"
VITE_API_MODE=live
VITE_API_BASE_URL=http://localhost:8001
"@ | Set-Content .env.local
```

### macOS／Linux 建立方式

```bash
cat > .env.local <<'EOF'
VITE_API_MODE=live
VITE_API_BASE_URL=http://localhost:8001
EOF
```

---

## 9. 安裝 Frontend Dependencies

```bash
npm ci
```

`npm ci` 會依照 `frontend/package-lock.json` 安裝固定版本的 dependencies。

---

## 10. 啟動 Frontend

```bash
npm run dev -- --host 127.0.0.1 --port 5173
```

開啟：

```
http://localhost:5173
```

此時應可看到 SeatPulse Home 頁面。

> **注意：** 預期 URL 為 `http://localhost:5173`。若 Vite 顯示「Port 5173 is in use」並自動切換至其他 port，代表 `5173` 已被其他程序使用。啟動前若需確認 port 狀態，請參閱下方「[Port 已被占用](#port-已被占用)」排查步驟，確認並釋放該 port 後再重新啟動 Vite。

---

## 11. 停止專案

先在 Frontend terminal 按下：

```
Ctrl+C
```

回到專案根目錄後停止 Docker services：

```bash
docker compose down
```

若希望保留 PostgreSQL data volume，請不要加入 `-v`。以下指令會連同 volume 一起刪除，除非確定要重建資料，否則不要執行：

```bash
docker compose down -v
```

---

# 建議 Demo 流程

專案啟動後，建議依照以下順序展示（完整步驟請見 [`docs/demo/SEATPULSE_DEMO_SCRIPT.md`](docs/demo/SEATPULSE_DEMO_SCRIPT.md)）：

1. 開啟 `Home`（`/`）
2. 使用 `Register`（`/register`）建立帳號
3. 使用 `Login`（`/login`）登入
4. 進入 `Reservation`（`/reservation`）
5. 選擇 restaurant
6. 選擇 date 與 time slot
7. 展示 State A／B／C 三種 availability state
8. 建立直接訂位或加入 waitlist
9. 進入 `Confirmation`（`/confirmation`）查看 countdown
10. 在 `My Reservations`（`/account/reservations`）查看訂位狀態
11. 在 `Waitlist`（`/waitlist`）查看自己的候補順位
12. 展示候補 promotion 後前往 `Confirmation`
13. 開啟 `About`（`/about`）查看架構與測試證據
14. 開啟 `Future`（`/future`）查看尚未包含在 v1 的規劃

---

# 專案解決的問題

一般餐廳訂位系統不只需要建立 reservation。當多名使用者同時搶同一個時段時，系統必須回答：

- 是否可能超賣？
- 相同 request 重送會不會建立兩筆 reservation？
- 已滿時能否安全加入 waitlist？
- 取消 confirmed reservation 後要如何遞補？
- 候補成功後，座位要保留多久？
- Frontend 顯示有空位時，是否代表提交一定成功？
- 如何證明 transaction 在 concurrency 下仍正確？

SeatPulse 透過 Backend transaction、row locking、idempotency、狀態規則與自動化測試處理這些問題。

---

# 核心功能

## 高併發訂位

多人同時對相同 slot 建立 reservation 時，Backend 會在 transaction 中取得 row lock 並重新檢查目前 occupied 數量。

Frontend 顯示的 availability 只提供操作提示。最終判定仍由以下 API 與資料庫 transaction 負責：

```
POST /reservations
```

## Confirmed Capacity 防超賣

每個時段容量以以下欄位為準：

```
restaurant_slots.capacity
```

以下狀態的 reservation **計入** occupied capacity：

- `pending_confirmation`（等待確認中，已佔座位）
- `confirmed`（已完成訂位）

核心 invariant：

```
occupied_count = COUNT(status IN ('pending_confirmation', 'confirmed'))
occupied_count <= restaurant_slots.capacity
```

以下狀態**不計入** occupied capacity：

- `waitlisted`（候補中，不佔座位）
- `cancelled`（已取消）

## Idempotency

Client 可以在建立 reservation 時提供 idempotency key。當相同 request 因為 timeout、網路問題或重試而再次送出時，Backend 會回傳原本的結果，而不是建立第二筆 reservation。

Idempotency replay 必須早於：

- duplicate active reservation 檢查
- slot full 檢查

否則正常 retry 可能被錯誤判定為重複訂位或時段已滿。

## Duplicate Active Reservation

SeatPulse 將以下情況定義為 duplicate active reservation：

```
相同 slot_id + 相同 customer_id + 狀態屬於 active
（pending_confirmation、confirmed、waitlisted）
```

同一名顧客不能在相同 slot 同時持有多筆 active reservation。`cancelled` 不屬於 active reservation。

## Live Waitlist

當 confirmed capacity 已滿，但 waitlist 尚有空間時，會員可以加入真實候補名單。Waitlist 功能包含：

- 使用者自己的 active waitlisted reservations
- 使用者自己的 `queue_position`
- 匿名 `#1` 到 `#N` 候補視覺
- 取消候補
- 候補成功後進入 `pending_confirmation`
- 前往 `Confirmation` 完成訂位

SeatPulse 不會顯示其他候補者的個人資料（姓名、Email、customer ID、建立時間）。

## Waitlist Promotion

當 confirmed reservation 被取消並釋出容量時，符合條件的 waitlisted reservation 可被 promotion 為 `pending_confirmation`。

Promotion 後使用者必須在期限內完成確認。若超過期限，該 reservation 不會自動成為 `confirmed`。

## Confirmation Countdown

`Confirmation` 頁面的 countdown 使用 Backend 回傳的：

```
server_now
expires_at
```

Frontend 不建立獨立 deadline。直接進入 `/confirmation` 且沒有待確認訂位時，頁面會顯示：

```
目前沒有待確認訂位
```

等待逾時時，頁面會顯示：

```
等候逾時，請再次建立訂單
```

此時 Confirm 按鈕仍會保留在頁面上，但呈現 disabled 狀態。

---

# Reservation Availability States

Reservation 頁面會顯示三種 advisory availability state。

## State A：可直接訂位

此時段仍有 confirmed capacity。使用者可以直接建立 reservation。

## State B：confirmed 已滿，但仍可候補

此時段無法再直接建立 confirmed reservation，但 waitlist 尚有空間。Frontend 會：

- 顯示斜線狀態
- 顯示中文候補提示
- 自動啟用 `allow_waitlist`
- 允許使用者提交候補 request

## State C：confirmed 與 waitlist 都已滿

Frontend 會：

- 顯示 disabled state
- 使用白色時段格
- 顯示「候補已滿」

使用者無法選取此 slot。

## Availability Read Model

Backend 的 slot response 包含以下 read-only fields：

```
confirmed_remaining
waitlist_remaining
can_reserve
can_join_waitlist
is_waitlist_full
```

這些欄位用於改善 Frontend 操作體驗。它們不保證提交時仍有相同 availability，因為其他使用者可能在讀取 slot 與提交 reservation 之間完成訂位。

```
Availability UI 是 advisory
POST /reservations 與 database transaction 才是最終 authority
```

---

# Reservation Status

| Status | 是否計入 occupied capacity | 是否屬於 active reservation | 說明 |
|--------|--------------------------|---------------------------|------|
| `pending_confirmation` | 是 | 是 | 等待確認中，已佔座位 |
| `confirmed` | 是 | 是 | 已完成訂位 |
| `waitlisted` | 否 | 是 | 正在候補，不佔座位 |
| `cancelled` | 否 | 否 | 已取消，不可逆 |

**注意：** `expired` 不是 persisted reservation status。它是一個衍生的 UI 生命週期描述：當 `pending_confirmation` 的 `expires_at` 已過時，Backend 會透過以下方式將該 reservation 轉為 `cancelled`（`cancellation_reason = 'confirmation_expired'`）：

- **延遲清理（Request-driven）**：`GET /reservation-lookup/{token}` 或 `GET /me/reservations` 會觸發 lazy expire 判斷。
- **手動清理**：執行 `docker compose exec api python scripts/expire_pending.py`。

Docker Compose 本地環境不啟動自動排程器，沒有 cron 或 background worker。`render.yaml` 定義了每 5 分鐘執行一次的 cron job，但目前尚未部署。逾期但尚未清理的 `pending_confirmation` row 在清理前仍計入 occupied capacity。資料庫不會儲存 `expired` 狀態值。

---

# Guest 與 Member 流程

## Guest Header

Guest 可以看到：

```
HOME  RESERVATION  WAITLIST  CONFIRMATION  ABOUT  FUTURE  REGISTER  LOGIN
```

Guest 進入 `/waitlist` 時：

- 不會自動 redirect
- 不會看到 fake reservation
- 會看到中文登入提示
- 可以前往 Login 或 Register

## Member Header

登入後可以看到：

```
HOME  RESERVATION  WAITLIST  CONFIRMATION  MY RESERVATIONS  THANKS  ABOUT  FUTURE  LOGOUT
```

Member 可以查看：

- 自己的 reservation
- 自己的 waitlist position
- promoted pending confirmation
- active 與 historical reservations

---

# 系統架構

```
React / Vite Frontend (localhost:5173)
        |
        | HTTP / JSON
        v
FastAPI API (localhost:8001)
        |
   +----+----+
   |         |
   v         v
PostgreSQL  Redis
(Source of  (Cache +
 Truth)      Rate-limit,
             fail-open)
```

| 類別 | 技術 |
|------|------|
| Frontend | React 18、Vite、Tailwind CSS |
| Backend | FastAPI、Uvicorn、Python 3.12 |
| Database | PostgreSQL 16（Docker Compose 本地 / Neon 部署） |
| Cache／Supporting State | Redis（Docker Compose 本地 / Upstash 部署），fail-open |
| Migration | Alembic（線性單 head） |
| Container | Docker Compose |
| Backend Test | pytest |
| Browser Test | Playwright |
| Load Test | JMeter |

---

# 測試策略

SeatPulse 將 correctness、browser flow 與 load evidence 分開處理。

## pytest

pytest 用於證明：

- Unit behavior
- API integration
- Database transaction
- Idempotency
- Duplicate-active rule
- Confirmed-capacity invariant
- Reservation concurrency
- Waitlist concurrency
- Promotion lifecycle
- Slot availability read model

目前整合版本的 Backend evidence：

```
398 passed, 0 failed, 2 warnings
```

最新 Model B concurrency closure（`ce0dc1111f360467409de8d19a137d121eb8fc2a`）：

```
Database: seatpulse_test_release_modelb_closure
Redis:    DB 5
```

歷史 Gate 2A 環境（`1ddc439`，397 passed）：

```
Database: seatpulse_test_release_gate2
Redis:    DB 2
```

完整 suite 使用獨立 PostgreSQL database 與獨立 Redis database 執行，不使用 release demo database。

## Playwright

Playwright 用於驗證：

- Guest／Member Header
- Register／Login
- Home Desktop／Mobile
- Reservation restaurant／date／time interaction
- State A／B／C
- Waitlist queue position
- Waitlist cancellation
- Promotion to Confirmation
- Confirmation empty／pending／expired states
- My Reservations
- Thanks
- About／Future
- Desktop／Mobile horizontal overflow

目前整合版本的 Browser evidence：

```
67 passed, 0 failed, 3 expected skips
```

Gate 2B closure 使用：

```
Database:      seatpulse_test_release_gate2b_closure
Redis:         DB 4
Temporary API: http://localhost:8002
```

Node-side fixture 透過 `E2E_API_BASE_URL`；Browser Frontend 透過 `VITE_API_BASE_URL` 連到 isolated API，因此不會污染 release database。

## JMeter

JMeter 用於：

- Load test
- Demo evidence
- Request throughput 觀察
- API response 行為展示

JMeter 不能單獨證明系統不會超賣。防超賣 correctness 來自：

- Database invariant
- Transaction design
- Row locking
- pytest concurrency test
- Isolated database evidence

Playwright 也不能取代 Backend transaction 與 concurrency test。

---

# Release Evidence

目前 release candidate 已驗證：

```
Backend pytest:      398 passed, 0 failed, 2 warnings
Frontend Playwright: 67 passed, 0 failed, 3 expected skips
Alembic:             single head f8a3b1c2d4e5
Release API:         http://localhost:8001/health → {"status": "ok"}
```

Release database 的最終 snapshot：

| 檢查項目 | 結果 |
|---------|------|
| Active canonical restaurants | 6 |
| Active E2E-/TEST- restaurants | 0 |
| Active restaurant slot rows | 288 |
| Model B capacity violations（pending_confirmation + confirmed > capacity） | 0 |
| Model B duplicate-active violations（pending_confirmation + confirmed + waitlisted） | 0 |

`288` 是目前 rolling seed 的 snapshot，不是永久固定數量。零筆 DB invariant violation 只代表目前 release database snapshot 是乾淨的。更完整的 concurrency correctness 證據來自 transaction design 與 isolated pytest suite。

---

# 專案限制

SeatPulse v1 尚未包含：

- 真實 Email notification
- 真實 SMS notification
- WebSocket 即時候補更新
- Server-Sent Events
- 跨顧客候補個人資料
- OAuth social login
- Kafka
- Kubernetes
- Microservices
- Chaos testing infrastructure
- Production-grade observability stack
- 正式 production deployment

Waitlist position 需要重新整理頁面才能取得最新狀態。Availability display 為 advisory，無法取代 Reservation POST transaction。在 `PUBLIC_DEMO_MODE=true` 時，不提供完整 admin mutation capability。

---

# AI 協作說明

本專案使用 Claude Code 協助部分開發工作，包括：

- Scaffold
- Router／Schema 骨架
- Frontend 視覺實作
- Test skeleton
- Playwright coverage
- README 與 evidence report 草稿
- Diff review
- 文件整理

AI output 不被直接視為 correctness 證據。核心 correctness 仍依賴：

- Reservation transaction design
- Idempotency ordering
- Database invariant
- Concurrency tests
- pytest
- Playwright
- Git commits
- 可重做的測試證據
- 人工 code review

以下 Claude workflow extension 並未包含在 v1，屬於 future exploration（不能宣稱已完成）：

- Hooks
- Skills
- Subagents（正式 MCP／plugin 架構）
- Unsloth

---

# 常見問題

## Backend 無法啟動

先確認 Docker Desktop 正在執行：

```bash
docker compose ps
docker compose logs --tail=100 api
```

確認 `.env` 存在，並執行：

```bash
docker compose config
```

## `/health` 無法連線

確認 `api` container 是否正常：

```bash
docker compose ps
```

查看 logs：

```bash
docker compose logs --tail=100 api
```

確認 port `8001` 沒有被其他程式占用。

## Frontend 顯示 mock data

確認 `frontend/.env.local` 包含：

```env
VITE_API_MODE=live
VITE_API_BASE_URL=http://localhost:8001
```

修改 `.env.local` 後需要重新啟動 Vite：

```bash
npm run dev -- --host 127.0.0.1 --port 5173
```

## Frontend 無法連到 Backend

先確認：

```
http://localhost:8001/health
```

可以正常回傳：

```json
{"status": "ok"}
```

再確認 Frontend 使用：

```env
VITE_API_BASE_URL=http://localhost:8001
```

## Port 已被占用

### Windows PowerShell 查詢 `5173`

```powershell
Get-NetTCPConnection -LocalPort 5173 -State Listen
```

### Windows PowerShell 查詢 `8001`

```powershell
Get-NetTCPConnection -LocalPort 8001 -State Listen
```

停止 process 前，請先確認該 process 確實屬於本專案。請勿盲目終止所有 Node.js 或 Vite 程序——系統中可能有與本專案無關的 Node 服務正在運行。確認 process 的命令列路徑確實指向本專案 `frontend` 目錄後，再決定是否停止。

---

# 延伸文件

完整 release evidence：

```
docs/agents/final_release_report_integrated.md
```

Evidence index：

```
docs/evidence/FINAL_EVIDENCE_INDEX.md
```

Demo script：

```
docs/demo/SEATPULSE_DEMO_SCRIPT.md
```

Demo deck：

```
docs/demo/SEATPULSE_DEMO_DECK.md
```

---

# 專案狀態

SeatPulse 目前為 demo-ready release candidate。

目前已完成：

- Transaction-safe reservation flow
- Confirmed-capacity protection（`pending_confirmation + confirmed` 計入）
- Idempotency
- Live Waitlist
- Queue position
- Waitlist cancellation
- Waitlist promotion
- Confirmation countdown
- Slot availability read model
- State A／B／C Frontend
- My Reservations
- Thanks
- Desktop／Mobile responsive pages
- Backend correctness verification（398 passed）
- Browser-flow verification（67 passed）
- Release evidence consolidation

正式 production deployment 尚未包含在目前版本。
