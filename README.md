# SeatPulse

SeatPulse 是一個以後端設計為核心的作品集專案，專注於展示餐廳訂位系統在高併發情境下的資料一致性、Idempotency、Waitlist 流程、Cache 策略與會員驗證設計。

技術選擇以可驗證性為優先：所有核心正確性主張均由整合測試在真實 PostgreSQL 環境中驗證，並附有 DB invariant 查詢結果作為輔助佐證。本專案為作品集用途，非商業正式環境部署。

---

## Live Demo

| 連結 | 說明 |
|---|---|
| [Swagger UI](https://seatpulse-api.onrender.com/docs) | 互動式 API 文件，主要公開進入點 |
| [Health Check](https://seatpulse-api.onrender.com/health) | `{"status": "ok"}` |
| [API Base URL](https://seatpulse-api.onrender.com) | 根路徑 `/` 無實作，回傳 404；請使用 `/docs` |
| [GitHub](https://github.com/allenlu204/seatpulse) | 原始碼 |

> 部署架構使用 Render Web Service（新加坡區）+ Neon PostgreSQL + Upstash Redis。
> 公開 Demo 模式下 Admin 寫入端點已停用。

---

## 專案重點

**Reservation 核心**
- `SELECT ... FOR UPDATE` slot-level Row-level Locking，防止超賣
- Confirmed / Waitlisted / Cancelled 三種訂位狀態
- 取消已確認訂位時，自動依 FIFO 順序升格最早的 Waitlisted 訂位
- Waitlist 上限固定為 20（`DEFAULT_WAITLIST_CAPACITY`）

**資料一致性保護（資料庫層）**
- Check constraint：`capacity > 0`、`ends_at > starts_at`
- Check constraint：status 只允許 `confirmed / cancelled / waitlisted`
- Partial unique index：同一 (slot, customer) 最多一筆 active 訂位（`confirmed` 或 `waitlisted`）
- Partial unique index：同一 (customer, idempotency_key) 不可重複（key IS NOT NULL）

**Idempotency**
- 選用 `idempotency_key`：相同 key replay 回傳原訂位 200
- Key 與不同 slot_id 組合時回傳 409 `idempotency_key_conflict`
- Pre-lock 與 post-lock 雙重檢查 + IntegrityError 捕獲兜底

**會員與訪客雙軌流程**
- 會員：JWT Bearer Token 認證，透過 `/me/reservations` 管理個人訂位
- 訪客/公開：透過 `/reservation-lookup/{public_lookup_token}` 查詢與取消，不需 ID

**Redis Cache-Aside（餐廳查詢）**
- 列表與詳情分別有獨立 Cache key
- TTL 300 秒；寫入時主動 invalidate list key
- 任何 Redis 錯誤自動 fallback 至 PostgreSQL，不影響服務

**Rate Limiting（Redis-based，fail-open）**
- 各端點使用 HMAC-SHA256 識別符雜湊，原始 email / IP / token 不進入 Redis key
- Redis 故障時 fail-open（允許請求通過），不阻斷服務

---

## 架構

```mermaid
flowchart LR
    Client[Swagger / Client]
    API["Render Web Service<br/>FastAPI + Uvicorn<br/>(Singapore)"]
    DB[("Neon PostgreSQL<br/>(ap-southeast-1)")]
    Redis[("Upstash Redis<br/>(Singapore)")]

    Client --> API
    API --> DB
    API --> Redis
```

**職責分工**

- **PostgreSQL**：使用者、餐廳、slots、訂位、容量、狀態、Idempotency、Waitlist 排序的唯一資料來源（source of truth）
- **Redis**：餐廳查詢 Cache-Aside（可選，CACHE_ENABLED）+ Rate Limiting（可選，RATE_LIMIT_ENABLED）。兩者均為 fail-open，Redis 不參與訂位正確性的判斷
- **Render Web Service**：`preDeployCommand: alembic upgrade head` 在每次部署前自動執行 migration

---

## 核心訂位流程

```
POST /reservations  或  POST /me/reservations
```

1. 取出請求參數（slot_id、customer_id、idempotency_key、allow_waitlist）
2. Idempotency pre-check：如有重複 key 立即回傳原訂位（不鎖定）
3. `SELECT ... FOR UPDATE` 鎖定 `restaurant_slots` 對應行
4. Idempotency post-lock re-check（捕獲 pre-check 與鎖定之間的競爭窗口）
5. Duplicate active reservation 檢查（同一 slot + customer 已有 confirmed/waitlisted）
6. 計算 confirmed 數量：`confirmed_count < capacity` → 建立 confirmed；否則依 allow_waitlist 決定 waitlisted 或回傳 409
7. INSERT + COMMIT（釋放行鎖）
8. 新建 → 201；replay → 200

---

## 取消與 Waitlist 升格

```
POST /me/reservations/{id}/cancel
POST /reservation-lookup/{token}/cancel
```

1. 讀取訂位（未加鎖）
2. 若已是 `cancelled` 直接回傳（idempotent fast path）
3. 鎖定同一 slot 的 `restaurant_slots` 行（與 create 使用相同鎖）
4. 再次讀取訂位（post-lock re-read，防止併發 cancel 競爭）
5. 將 status 改為 `cancelled`
6. 若原狀態為 `confirmed`：選取 `created_at ASC, id ASC` 最早的 waitlisted 訂位升格為 confirmed（FIFO）
7. COMMIT

---

## 會員與訪客雙軌流程

**會員（JWT 認證）**

| 步驟 | 端點 |
|---|---|
| 註冊 | `POST /auth/register` |
| 登入，取得 Bearer Token | `POST /auth/login` |
| 查看個人資料 | `GET /auth/me` |
| 建立訂位 | `POST /me/reservations` |
| 查詢個人訂位清單 | `GET /me/reservations` |
| 取消個人訂位 | `POST /me/reservations/{id}/cancel` |

**訪客/公開（Token 查詢）**

| 步驟 | 端點 |
|---|---|
| 建立訂位（回傳 `public_lookup_token`） | `POST /reservations` |
| 用 token 查詢訂位詳情 | `GET /reservation-lookup/{token}` |
| 用 token 取消訂位 | `POST /reservation-lookup/{token}/cancel` |

`public_lookup_token` 是每筆訂位建立時自動產生的 URL-safe 隨機字串（`secrets.token_urlsafe(32)`）。訪客不需要帳號，也不需要暴露資料庫內部 UUID，即可查詢與管理自己的訂位。

---

## Redis Cache 設計

**Cache key**

| 類型 | Key |
|---|---|
| 餐廳列表 | `seatpulse:cache:v1:restaurants:list` |
| 餐廳詳情 | `seatpulse:cache:v1:restaurant:{restaurant_id}` |

**Cache-Aside 流程**

- Cache hit → 回傳快取資料，不查 DB
- Cache miss → 查 PostgreSQL，回傳後寫入 Redis（TTL 300s）
- `POST /restaurants`（新增餐廳）→ 主動刪除 list key
- Redis `get` / `set` / `delete` 任何 Exception → 記錄 warning log，不影響回應
- Redis 失敗或未初始化 → 請求直接查 PostgreSQL（fallback）
- **PostgreSQL 是資料的唯一來源，Redis 不影響訂位正確性**

---

## Idempotency 與重複保護

**Idempotency key（選用）**

| 情境 | 回應 |
|---|---|
| 第一次建立 | 201 Created |
| 相同 key + 相同 slot replay | 200 OK（回傳原訂位） |
| 相同 key + 不同 slot_id | 409 `idempotency_key_conflict` |

**Duplicate active reservation 保護**

- 同一 (slot_id, customer_id) 已存在 confirmed 或 waitlisted 訂位時，回傳 409 `duplicate_active_reservation`
- 由 partial unique index `uniq_active_reservation_per_customer_slot` 在資料庫層強制

---

## 技術堆疊

| 類別 | 技術 |
|---|---|
| API | FastAPI 0.115+, Uvicorn |
| Database | PostgreSQL 16, SQLAlchemy 2.0, psycopg2-binary |
| Cache / Rate Limiting | Redis (redis-py 5+) |
| Migration | Alembic（head: `c7d3e1f4a2b9`） |
| Authentication | PyJWT (HS256), pwdlib[argon2] (Argon2id) |
| Validation | Pydantic 2, pydantic-settings |
| Testing | pytest, httpx / TestClient |
| Load Testing | JMeter（補充性佐證） |
| 本地環境 | Docker Compose |
| 雲端部署 | Render Web Service + Neon PostgreSQL + Upstash Redis |
| Python 版本 | 3.12.13（`.python-version` pin） |

---

## API 端點總覽

| Method | Endpoint | 認證 | 說明 |
|---|---|---|---|
| GET | `/health` | 無 | Health check |
| POST | `/auth/register` | 無 | 註冊會員 |
| POST | `/auth/login` | 無 | 登入，取得 JWT |
| GET | `/auth/me` | JWT | 取得目前登入使用者 |
| GET | `/restaurants` | 無 | 列出餐廳（有 Cache） |
| GET | `/restaurants/{id}` | 無 | 餐廳詳情（有 Cache） |
| GET | `/restaurants/{id}/slots` | 無 | 列出該餐廳時段 |
| GET | `/slots/{slot_id}` | 無 | 單一時段詳情 |
| POST | `/reservations` | 無 | 建立訂位（訪客流程） |
| POST | `/me/reservations` | JWT | 建立訂位（會員流程） |
| GET | `/me/reservations` | JWT | 查詢個人訂位清單 |
| POST | `/me/reservations/{id}/cancel` | JWT | 取消個人訂位 |
| GET | `/reservation-lookup/{token}` | 無 | 用 token 查詢訂位 |
| POST | `/reservation-lookup/{token}/cancel` | 無 | 用 token 取消訂位 |
| POST | `/restaurants` | 無（Admin guard） | 新增餐廳（Demo 模式停用） |
| POST | `/restaurants/{id}/slots` | 無（Admin guard） | 新增時段（Demo 模式停用） |
| POST | `/reservations/{id}/cancel` | 無（Legacy guard） | 直接 ID 取消（Demo 模式停用） |

> Demo 模式（`PUBLIC_DEMO_MODE=true`）下，Admin 端點從 OpenAPI schema 隱藏，且 runtime 回傳 404。

---

## 本地開發

**需求**：Docker、Docker Compose

```bash
git clone https://github.com/allenlu204/seatpulse.git
cd seatpulse
cp .env.example .env
# 編輯 .env，填入 JWT_SECRET_KEY（至少 32 bytes）
docker compose up --build
```

- API：http://localhost:8001
- Swagger UI：http://localhost:8001/docs

**執行 Migration**

```bash
docker compose exec api alembic upgrade head
docker compose exec api alembic current
```

**執行測試**

```bash
docker compose exec api pytest -v
```

**載入 Demo 資料**

```bash
docker compose exec api python scripts/seed_demo.py
```

**停止服務**

```bash
docker compose down
```

---

## 環境變數

以下為變數名稱與說明，請勿在原始碼或版本控制中填入真實值。

**必填 Secret（需手動設定）**

| 變數 | 說明 |
|---|---|
| `JWT_SECRET_KEY` | JWT 簽名金鑰，至少 32 bytes。生成：`python -c "import secrets; print(secrets.token_hex(32))"` |
| `DATABASE_URL` | PostgreSQL 連線字串（本地預設已設定；Neon 部署時手動填入） |
| `REDIS_URL` | Redis 連線字串（本地預設已設定；Upstash 部署時手動填入） |
| `RATE_LIMIT_SECRET` | Rate limiting HMAC 金鑰（RATE_LIMIT_ENABLED=true 且 PUBLIC_DEMO_MODE=true 時必填） |
| `ALLOWED_ORIGINS` | CORS 允許的 origin 列表（逗號分隔） |

**可選設定（有預設值）**

| 變數 | 預設 | 說明 |
|---|---|---|
| `CACHE_ENABLED` | `true` | 是否啟用 Redis Cache |
| `RESTAURANT_CACHE_TTL_SECONDS` | `300` | Cache TTL（秒） |
| `RATE_LIMIT_ENABLED` | `false` | 是否啟用 Rate Limiting |
| `TRUST_PROXY_HEADERS` | `false` | 是否信任 X-Real-IP / X-Forwarded-For |
| `PUBLIC_DEMO_MODE` | `false` | 啟用後隱藏 Admin 端點並停用 CORS wildcard |
| `ADMIN_MUTATIONS_ENABLED` | `true` | 控制 POST /restaurants 與 POST /slots |
| `LEGACY_ID_CANCEL_ENABLED` | `true` | 控制 POST /reservations/{id}/cancel |
| `JWT_ALGORITHM` | `HS256` | JWT 演算法 |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | `30` | Token 有效期（分鐘） |
| `JWT_ISSUER` | `seatpulse-api` | JWT iss claim |
| `JWT_AUDIENCE` | `seatpulse-web` | JWT aud claim |

---

## Demo 資料

`scripts/seed_demo.py` 以冪等方式建立三間示範餐廳，每間各 4 個未來時段（從執行當日起 7 天後，每 3 天一個，UTC 中午，容量 3，時長 2 小時）：

- Glasshouse Bistro
- Courtyard Table
- Terrace Room

重複執行不會產生重複資料。Render 部署後執行方式：

```bash
render run --service-id <SVC_ID> -- python scripts/seed_demo.py
```

---

## 測試與驗證

**測試檔案與涵蓋範圍**

| 測試檔案 | 涵蓋範圍 |
|---|---|
| `test_auth.py` | 密碼雜湊、JWT claims、過期/簽名/aud/iss 驗證、concurrent 重複註冊 |
| `test_me_reservations.py` | 會員建立、查詢、取消訂位；JWT 保護 |
| `test_reservation_cancellation.py` | 取消訂位（confirmed/waitlisted/cancelled） |
| `test_reservation_concurrency.py` | 高併發防超賣（ThreadPoolExecutor + SELECT FOR UPDATE） |
| `test_reservation_idempotency.py` | Idempotency replay、key conflict |
| `test_reservation_lookup_token.py` | 公開 token 查詢與取消 |
| `test_reservation_waitlist.py` | Waitlist 建立、升格、容量上限 |
| `test_reservation_waitlist_concurrency.py` | 併發取消 + 升格正確性 |
| `test_restaurant_cache.py` | Cache hit/miss、invalidation、Redis 失敗 fallback、malformed payload |
| `test_rate_limit.py` | HMAC hash 驗證、閾值控制、fail-open、429 回應 |
| `test_public_demo_guards.py` | Demo 模式端點隱藏與 runtime 404 |
| `test_deployment_settings.py` | JWT_SECRET_KEY 驗證、CSV ALLOWED_ORIGINS 解析 |
| `test_demo_seed.py` | Seed 冪等性 |

**測試結果（在 Docker Compose 環境中執行）**

```
175 passed
```

**DB invariant 查詢**

```sql
SELECT rs.id, rs.capacity, COUNT(r.id) AS confirmed_count
FROM restaurant_slots rs
LEFT JOIN reservations r ON r.slot_id = rs.id AND r.status = 'confirmed'
GROUP BY rs.id, rs.capacity
HAVING COUNT(r.id) > rs.capacity;
```

預期結果：`0 rows`（任何返回列代表防超賣 invariant 被違反）

**JMeter 負載測試**

| 情境 | 虛擬使用者 | allow_waitlist | Slot 容量 | 預期結果 |
|---|---|---|---|---|
| A — 防超賣 | 100 | false | 1 | 1×201 confirmed，99×409 slot_full |
| B — Waitlist | 100 | true | 1 | 1×201 confirmed，≤20×201 waitlisted，≥79×409 waitlist_full |

JMeter 結果為補充性佐證；正確性保證來自 pytest 整合測試與 DB invariant 查詢。

---

## 部署架構

**服務清單**

| 服務 | 提供者 | 說明 |
|---|---|---|
| Web Service | Render（Singapore） | FastAPI，Starter plan，always-on |
| PostgreSQL | Neon（ap-southeast-1） | 外部管理，連線字串手動設定 |
| Redis | Upstash（Singapore） | 外部管理，TLS rediss:// URL |

**部署分支**：`deploy/render-interactive`

**Alembic**：`preDeployCommand: alembic upgrade head` 於每次部署前自動執行，head revision `c7d3e1f4a2b9`

**Secret 管理**：`DATABASE_URL`、`REDIS_URL`、`JWT_SECRET_KEY`、`RATE_LIMIT_SECRET`、`ALLOWED_ORIGINS` 均設定為 `sync: false`，需在 Render Dashboard 手動填入，不存入 `render.yaml`

**公開 Demo 設定**：`PUBLIC_DEMO_MODE=true`、`ADMIN_MUTATIONS_ENABLED=false`、`RATE_LIMIT_ENABLED=true`

---

## AI 協助開發說明

本專案使用 Jira 定義可驗證的任務與驗收條件，並使用 Claude Code 協助程式骨架、測試草稿、文件撰寫與重複性工程工作。

Transaction 設計、capacity invariant、Idempotency 語意、Waitlist 排序邏輯、程式碼審查與測試驗證均由人工主導決策。所有重要變更均通過測試執行、DB 查詢、git diff 與 build log 驗收。

---

## 已知限制

- **非正式環境部署**：作品集展示用途，未進行商業正式環境評估
- **無前端部署於 Render**：`frontend/` 目錄有 React 原型，但未包含在 Render Blueprint 中
- **根路徑無實作**：`GET /` 回傳 404；主要進入點為 `/docs` 和 `/health`
- **無 JWT revocation**：登出為 client 端操作，Token 在 `exp` 前仍有效
- **無 Refresh Token**：Access Token 有效期 30 分鐘，到期需重新登入
- **無 CI/CD pipeline**：測試需手動執行
- **單一區域架構**：所有服務位於新加坡區，無讀取副本或 failover
- **Rate Limiting IP 準確性**：`TRUST_PROXY_HEADERS=false`（預設），在 Render edge proxy 後 IP rate limit 準確性有限
- **Cache 無效延遲**：餐廳詳情 key 僅靠 TTL 過期，新增餐廳時不主動 invalidate 詳情 key（新增端點在 Demo 模式下已停用，實際影響有限）
- **Waitlist 容量**：上限固定為 20（程式碼常數），無每時段設定欄位
- **無密碼重設或 Email 驗證**：不在目前範疇內

---

## 待改進項目

- 前端整合（VITE_API_MODE=live 正式對接）
- GitHub Actions CI pipeline
- 結構化 JSON log（方便 log 聚合）
- Server-side JWT revocation（blacklist 機制）
- Cache hit/miss metrics（Prometheus/Grafana）
- 背景工作（定期清理過期 slot 等）
- Staging 環境

---

## 專案結構

```
app/
  api/
    routers/      # FastAPI routers（auth, restaurants, slots, reservations, me_reservations, reservation_lookup）
    deps.py       # JWT 驗證 dependency
    guards.py     # Demo mode runtime guards
  cache/          # Cache-Aside 實作
  rate_limit/     # Rate limiting 實作
  models/         # SQLAlchemy ORM models
  schemas/        # Pydantic request/response schemas
  services/       # 核心業務邏輯（reservation, auth, restaurant）
  config.py       # pydantic-settings 設定類
  db.py           # SQLAlchemy engine + session
  main.py         # FastAPI app 進入點

alembic/
  versions/       # 4 個 migration（0001 → 5c02afb5bf38 → a3f1e9d2c7b5 → c7d3e1f4a2b9）

tests/            # 13 個測試檔案，175 tests
scripts/
  seed_demo.py    # Demo 資料建立腳本
jmeter/           # JMeter 負載測試計畫與結果
docker-compose.yml
render.yaml       # Render Blueprint（一個 Web Service，外部 Neon + Upstash）
.python-version   # 3.12.13
```
