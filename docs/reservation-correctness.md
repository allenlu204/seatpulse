# Reservation Correctness

## 目標

SeatPulse 的核心後端價值在於：當多個使用者同時對同一個 restaurant slot 送出 reservation request 時，系統仍然必須避免 overselling。

本文件定義 reservation MVP 的資料不變量、交易正確性要求，以及後續測試必須驗證的條件。

---

## MVP 範圍

目前 MVP 只處理以下功能：

* restaurant slot
* reservation create
* reservation cancel
* basic waitlist flow
* concurrency correctness test
* DB invariant check
* JMeter evidence

暫不處理：

* 漂亮前端
* Jira automation
* AI assistant integration
* 舊 task management API integration
* advanced notification provider
* 複雜 dashboard

---

## Core Data Invariants

### 1. Slot Capacity Invariant

每一個 restaurant slot 都必須有固定的 capacity。

對任一 slot 而言，confirmed reservations 的數量不可超過該 slot 的 capacity。

```text
confirmed_reservation_count(slot_id) <= restaurant_slots.capacity
```

這是整個專案最重要的不變量。

---

### 2. Confirmed Reservation Count Invariant

只有 status = confirmed 的 reservation 才會計入 confirmed reservation count。

以下狀態不應計入 confirmed count：

* cancelled
* waitlisted

因此計算容量時，必須只統計 confirmed reservations。

---

### 3. No Duplicate Active Reservation Invariant

同一個 customer 不應該對同一個 restaurant slot 同時存在多筆 active reservation。

active reservation 包含：

* confirmed
* waitlisted

cancelled 不算 active reservation。

預期規則：

```text
同一個 customer_id + slot_id 最多只能有一筆 status in ('confirmed', 'waitlisted') 的 reservation
```

這個規則可透過 application validation、database constraint，或 partial unique index 達成。

---

### 4. Cancellation Invariant

當一筆 confirmed reservation 被取消後：

* reservation status 應從 confirmed 改為 cancelled
* 該 reservation 不再計入 confirmed count
* slot 的可用容量應被釋放
* 若存在 waitlisted reservation，後續可觸發 waitlist promotion flow

取消 reservation 不應直接刪除資料，應保留紀錄以利除錯與測試。

---

### 5. Waitlist Promotion Invariant

當 slot 已滿時，新的 reservation request 可以依策略進入 waitlisted。

當 confirmed reservation 被取消後，系統可以將 waitlist 中順位最高的一筆 reservation promoted 為 confirmed。

promotion rule 必須是 deterministic。

MVP 階段採用最簡單規則：

```text
依照 waitlisted reservation 的 created_at 由早到晚排序，最早進入 waitlist 的 reservation 優先 promoted。
```

---

## Minimum Correctness Case

後續 reservation transaction 必須通過以下最小正確性情境：

```text
一個 restaurant slot
capacity = 1
兩個 concurrent reservation requests
最多只能有一個 request 成為 confirmed
```

測試完成後，資料庫最終狀態必須符合：

```text
confirmed_reservation_count(slot_id) <= capacity
```

---

## Transaction Strategy Candidate

後續實作 reservation create 時，可考慮以下策略：

### Strategy A：SELECT ... FOR UPDATE

在 transaction 中鎖定 restaurant_slots row，確認目前 confirmed count 後再決定是否建立 confirmed reservation。

優點：

* 容易理解
* 容易解釋給面試官
* 適合 MVP correctness demo

風險：

* 高併發下可能增加等待時間
* 需要正確處理 transaction boundary

---

### Strategy B：transaction + constraint

透過 database constraint 或 partial unique index 輔助避免重複 active reservation。

優點：

* 可由 DB 強制保護部分不變量
* 可降低 application logic 漏判風險

限制：

* 單靠 unique constraint 不足以處理 capacity > 1 的 overselling
* 仍需要 transaction logic 保證 capacity invariant

---

### MVP 初步選擇

MVP 階段優先採用：

```text
SELECT ... FOR UPDATE + transaction + DB invariant check
```

原因：

* 最容易證明 capacity correctness
* 最容易寫 concurrency correctness test
* 最容易在 README 中解釋技術決策
* 適合作為後端作品集展示核心

---

## DB Invariant Query Draft

後續可用以下查詢檢查是否有 slot overselling：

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

預期結果：

```text
查詢結果應為空。
如果查詢出任何 row，代表系統發生 overselling。
```

---

## Day 1 Completion Criteria

Day 1 完成條件：

* 已建立 Jira issue：SPS-2 定義 reservation data invariants
* 已建立 docs/reservation-correctness.md
* 文件中包含 capacity invariant、confirmed count invariant、duplicate active reservation invariant、cancellation invariant、waitlist promotion invariant
* 已 commit 文件
* Jira issue 狀態可移至 Done
