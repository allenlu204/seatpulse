# Day 4 Reservation API

## Scope

本階段建立 `POST /reservations` API 基礎版。

此 issue 的目標是完成 reservation create API skeleton 與 basic sequential behavior，不處理 concurrency-safe transaction。

## API Contract

### Endpoint

`POST /reservations`

### Request

```json
{
  "slot_id": "uuid",
  "customer_id": "uuid",
  "idempotency_key": "optional string"
}
```
### Response
```json
{
  "id": "reservation uuid",
  "restaurant_id": "restaurant uuid",
  "slot_id": "slot uuid",
  "customer_id": "customer uuid",
  "idempotency_key": "demo-key-001",
  "status": "confirmed",
  "starts_at": "datetime",
  "ends_at": "datetime",
  "created_at": "datetime",
  "updated_at": "datetime"
}
```
### Behavior
slot 不存在：404 slot_not_found
customer 已有 active reservation：409 duplicate_active_reservation
capacity 未滿：建立 confirmed reservation
capacity 已滿：409 slot_full

active reservation 包含：

confirmed
waitlisted

不包含：

cancelled
Smoke Test Result

已完成以下手動 smoke test：

POST /reservations happy path：成功建立 confirmed reservation
slot full：回傳 409 slot_full
duplicate active reservation：回傳 409 duplicate_active_reservation
DB invariant query：預期為 0 rows，代表目前沒有 overselling
### Limitation

此版本尚未完成 concurrency-safe transaction。

SPS-6 將使用 database transaction + row lock 處理 anti-oversell correctness。SPS-4 不使用 SELECT ... FOR UPDATE，也不處理 concurrent request correctness。