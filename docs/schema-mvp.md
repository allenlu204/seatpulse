# Reservation Schema MVP

## Schema 設計目標

本文件定義 SeatPulse MVP 階段的最小資料庫 schema。

此 schema 的核心目標不是建立完整餐廳訂位平台，而是支援以下後端作品集主線：

* restaurant slot 建立與查詢
* reservation create
* reservation cancel
* basic waitlist flow
* anti-oversell transaction
* concurrency correctness test
* DB invariant check

本設計的核心資料不變量為：

```text
confirmed reservation count <= slot capacity
```

也就是對任一 restaurant slot 而言，狀態為 confirmed 的 reservations 數量不可超過該 slot 的 capacity。

---

## MVP Tables

MVP 階段使用三張主要資料表：

1. `restaurants`
2. `restaurant_slots`
3. `reservations`

### restaurants

`restaurants` 用來表示餐廳基本資料。

MVP 階段只保留必要欄位，不處理地址、圖片、評價、完整營業時間或權限設定。

### restaurant_slots

`restaurant_slots` 用來表示某家餐廳在某個具體時間區間可接受訂位的 slot。

每一筆 slot 都有自己的 `capacity`。
這是刻意設計，因為 reservation transaction 可以直接鎖定單一 slot row，並讀取該 slot 的 capacity snapshot。

### reservations

`reservations` 用來表示 customer 對某個 slot 的訂位紀錄。

MVP 階段不建立完整 users table，先以 `customer_id` 作為使用者識別。
`reservation.status` 只允許以下三種狀態：

* `confirmed`：已確認訂位，會計入 capacity
* `cancelled`：已取消，不計入 capacity
* `waitlisted`：候補中，不計入 capacity

只有 `confirmed` reservation 會計入 confirmed count。

## Constraint 設計

### capacity > 0

`restaurant_slots.capacity` 必須大於 0。

此 constraint 可避免建立沒有實際訂位容量的 slot。

```sql
CHECK (capacity > 0)
```

### ends_at > starts_at

`restaurant_slots.ends_at` 必須晚於 `starts_at`。

此 constraint 可避免建立時間區間錯誤的 slot。

```sql
CHECK (ends_at > starts_at)
```

### reservation status check

`reservations.status` 只允許：

* `confirmed`
* `cancelled`
* `waitlisted`

```sql
CHECK (status IN ('confirmed', 'cancelled', 'waitlisted'))
```

---

## Index 設計

### idx_reservations_slot_status

```sql
CREATE INDEX idx_reservations_slot_status
ON reservations (slot_id, status);
```

此 index 用來支援後續 transaction 中的 confirmed count 查詢：

```sql
SELECT COUNT(*)
FROM reservations
WHERE slot_id = :slot_id
  AND status = 'confirmed';
```

### idx_reservations_waitlist_order

```sql
CREATE INDEX idx_reservations_waitlist_order
ON reservations (slot_id, status, created_at, id);
```

此 index 用來支援後續 waitlist promotion。

MVP 階段的 waitlist 遞補規則採 deterministic FIFO：

```text
created_at ASC, id ASC
```

也就是最早進入 waitlist 的 reservation 優先被 promoted。

### uniq_active_reservation_per_customer_slot

```sql
CREATE UNIQUE INDEX uniq_active_reservation_per_customer_slot
ON reservations (slot_id, customer_id)
WHERE status IN ('confirmed', 'waitlisted');
```

此 partial unique index 用來避免同一個 customer 對同一個 slot 同時存在多筆 active reservation。

active reservation 包含：

* `confirmed`
* `waitlisted`

`cancelled` 不算 active，因此取消後可以重新訂位。

此 index 只能防止同一 customer 重複訂位，不能單獨防止不同 customer 造成 overselling。
防止 overselling 仍需要後續 reservation transaction logic。

## DB Invariant Query

後續可用以下 SQL 檢查是否發生 overselling：

```sql
SELECT
    rs.id AS slot_id,
    rs.capacity,
    COUNT(r.id) AS confirmed_count
FROM restaurant_slots rs
LEFT JOIN reservations r
    ON r.slot_id = rs.id
   AND r.status = 'confirmed'
GROUP BY rs.id, rs.capacity
HAVING COUNT(r.id) > rs.capacity;
```

預期結果應為空。

如果查出任何 row，代表該 slot 的 confirmed reservation count 已超過 capacity，系統發生 overselling。

---

## Out of Scope

MVP 階段暫不處理以下 schema：

* `users` table：先使用 `customer_id`
* `payments` table：訂位付款不是 correctness 主線
* `notifications` table：Day 9 再處理 fake notification worker
* `capacity_id` / capacity template：MVP 使用 slot-level capacity snapshot
* `opening_hours` engine：MVP 直接使用具體的 restaurant slots
* `priority hash`：waitlist 初版採 deterministic FIFO
* `status_check_at`：MVP 中 availability 由 capacity 與 confirmed count 即時計算
* restaurant images / reviews：不影響 reservation correctness
* auth / RBAC：非本階段主線

---

## 後續 Issue 依賴

此 schema 將支援以下後續工作：

* SPS-4：建立 reservation create API skeleton
* SPS-6：Implement reservation transaction anti-oversell logic
* SPS-7：加入 reservation concurrency correctness test
* SPS-8：實作 reservation cancellation MVP
* SPS-9：實作 basic waitlist promotion flow
* SPS-10：建立 JMeter reservation load test evidence

### 核心SQL草稿

CREATE TABLE restaurants (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE restaurant_slots (
    id UUID PRIMARY KEY,
    restaurant_id UUID NOT NULL REFERENCES restaurants(id),
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (ends_at > starts_at)
);
CREATE TABLE reservations (
    id UUID PRIMARY KEY,
    slot_id UUID NOT NULL REFERENCES restaurant_slots(id),
    customer_id UUID NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (
        status IN ('confirmed', 'cancelled', 'waitlisted')
    ),
    idempotency_key VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_at TIMESTAMPTZ
);
CREATE INDEX idx_reservations_slot_status
ON reservations (slot_id, status);
CREATE INDEX idx_reservations_waitlist_order
ON reservations (slot_id, status, created_at, id);
CREATE UNIQUE INDEX uniq_active_reservation_per_customer_slot
ON reservations (slot_id, customer_id)
WHERE status IN ('confirmed', 'waitlisted');

### Schema Decision Record
Decision 1：capacity 放在 restaurant_slots，不放 restaurants，因為 capacity 是 slot-level concept。
Decision 2：不做 capacity_id，因為 MVP 需要 transaction 可直接鎖定 slot row 並讀取 capacity snapshot。MVP 使用 slot-level capacity snapshot。
Decision 3：restaurant_slots 必須 foreign key 到 restaurants。
Decision 4：restaurant 不放 start_at / end_at，不在 restaurants 儲存 start_at / end_at，因為營業時間規則與可訂位時段是不同概念。
Decision 5：restaurant_slots 使用 starts_at / ends_at，且必須是具體日期時間。
Decision 6：starts_at / ends_at 使用 TIMESTAMPTZ。
Decision 7：DB 與 application 都要驗證 ends_at > starts_at。
Decision 8：MVP 不做 opening hours engine。
Decision 9：MVP 不做 priority hash，waitlist 初版採 deterministic FIFO。
Decision 10：MVP 不做 status_check_at，availability 由 confirmed count 即時計算。後續可考量為單一店面訂位系統或訂位平台。

